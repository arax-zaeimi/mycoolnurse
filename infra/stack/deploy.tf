# GitHub Actions deploys with a short-lived role (OIDC): no AWS keys are stored in GitHub.

resource "aws_iam_openid_connect_provider" "github" {
  count          = var.create_oidc_provider ? 1 : 0
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_openid_connect_provider" "github" {
  count = var.create_oidc_provider ? 0 : 1
  url   = "https://token.actions.githubusercontent.com"
}

# GitHub's token names the repo either by name or, in the newer "immutable" format, by name
# and numeric id (so a renamed or re-created repo can't inherit access). Trust both.
data "github_user" "owner" {
  username = var.github_owner
}

data "github_repository" "this" {
  name = var.github_repo
}

locals {
  deploy_subjects = [
    "repo:${var.github_owner}/${var.github_repo}:ref:refs/heads/main",
    "repo:${var.github_owner}@${data.github_user.owner.id}/${var.github_repo}@${data.github_repository.this.repo_id}:ref:refs/heads/main",
  ]
  oidc_provider_arn = var.create_oidc_provider ? aws_iam_openid_connect_provider.github[0].arn : data.aws_iam_openid_connect_provider.github[0].arn
}

resource "aws_iam_role" "deploy" {
  name = "${var.name}-github-deploy"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = local.oidc_provider_arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          # Only the main branch of this repo can deploy.
          "token.actions.githubusercontent.com:sub" = local.deploy_subjects
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "deploy" {
  name = "deploy"
  role = aws_iam_role.deploy.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = "s3:ListBucket", Resource = aws_s3_bucket.site.arn },
      { Effect = "Allow", Action = ["s3:PutObject", "s3:DeleteObject"], Resource = "${aws_s3_bucket.site.arn}/*" },
      { Effect = "Allow", Action = "cloudfront:CreateInvalidation", Resource = aws_cloudfront_distribution.site.arn },
      { Effect = "Allow", Action = ["lambda:UpdateFunctionCode", "lambda:GetFunction", "lambda:GetFunctionConfiguration"], Resource = aws_lambda_function.api.arn },
      # Writes the AI keys from GitHub secrets. Write only: the workflow can't read them back.
      # SecureStrings use the AWS-managed aws/ssm key, whose key policy already allows this.
      { Effect = "Allow", Action = "ssm:PutParameter", Resource = local.key_arns },
    ]
  })
}

resource "github_actions_variable" "deploy" {
  for_each = var.manage_github ? {
    AWS_REGION      = var.region
    AWS_DEPLOY_ROLE = aws_iam_role.deploy.arn
    SITE_BUCKET     = aws_s3_bucket.site.bucket
    DISTRIBUTION_ID = aws_cloudfront_distribution.site.id
    API_FUNCTION    = aws_lambda_function.api.function_name
    KEY_PREFIX      = "/${var.name}"
  } : {}
  repository    = var.github_repo
  variable_name = each.key
  value         = each.value
}

# A monthly email if this AWS account's total spend passes the limit (the AI providers bill you separately:
# watch those on the admin dashboard's Usage & cost page and in each provider's console).
resource "aws_budgets_budget" "monthly" {
  count        = var.budget_email != "" ? 1 : 0
  provider     = aws.global
  name         = "${var.name}-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.budget_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"


  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = [var.budget_email]
  }
  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.budget_email]
  }
}
