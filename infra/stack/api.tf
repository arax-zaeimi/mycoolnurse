# The API: one Lambda function behind an HTTP API. It holds the only path to the AI
# keys, checks sign-ins, and reads and writes the table.

data "archive_file" "server" {
  type        = "zip"
  source_file = "${path.module}/../../server/dist/index.mjs" # cd server && npm run bundle
  output_path = "${path.module}/.build/server.zip"
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${var.name}-api"
  retention_in_days = 30
}

resource "aws_iam_role" "api" {
  name = "${var.name}-api"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Principal = { Service = "lambda.amazonaws.com" }, Action = "sts:AssumeRole" }]
  })
}

resource "aws_iam_role_policy" "api" {
  name = "app"
  role = aws_iam_role.api.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "Logs"
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.api.arn}:*"
      },
      {
        Sid      = "Table"
        Effect   = "Allow"
        Action   = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem", "dynamodb:Query"]
        Resource = aws_dynamodb_table.main.arn
      },
      {
        # SecureStrings use the AWS-managed aws/ssm key, whose key policy already lets
        # SSM decrypt for this account, so no KMS statement is needed.
        Sid      = "AiKeys"
        Effect   = "Allow"
        Action   = "ssm:GetParameters"
        Resource = [for p in aws_ssm_parameter.key : p.arn]
      },
      {
        Sid    = "ManageNurses"
        Effect = "Allow"
        Action = [
          "cognito-idp:ListUsers", "cognito-idp:ListUsersInGroup",
          "cognito-idp:AdminEnableUser", "cognito-idp:AdminDisableUser", "cognito-idp:AdminUserGlobalSignOut",
          "cognito-idp:AdminAddUserToGroup", "cognito-idp:AdminRemoveUserFromGroup", "cognito-idp:AdminDeleteUser",
        ]
        Resource = aws_cognito_user_pool.main.arn
      },
      {
        # Slow AI work (writing and grading live cases) runs in a second, background
        # invocation of this same function, so it isn't cut off at the web request's 30 s.
        Sid      = "BackgroundJobs"
        Effect   = "Allow"
        Action   = "lambda:InvokeFunction"
        Resource = aws_lambda_function.api.arn
      },
    ]
  })
}

resource "aws_lambda_function" "api" {
  function_name    = "${var.name}-api"
  role             = aws_iam_role.api.arn
  runtime          = "nodejs22.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = data.archive_file.server.output_path
  source_code_hash = data.archive_file.server.output_base64sha256
  memory_size      = 512
  # Web requests are still cut at 30 s by the HTTP API, and the code keeps its own AI calls
  # inside that. The longer limit is for background jobs (live cases), which get 4 minutes.
  timeout = 300

  environment {
    variables = {
      TABLE_NAME          = aws_dynamodb_table.main.name
      USER_POOL_ID        = aws_cognito_user_pool.main.id
      USER_POOL_CLIENT_ID = aws_cognito_user_pool_client.app.id
      KEY_PARAM_PREFIX    = "/${var.name}"
    }
  }

  logging_config {
    log_format = "Text"
    log_group  = aws_cloudwatch_log_group.api.name
  }

  # Later code comes from the GitHub deploy (lambda update-function-code);
  # Terraform only uploads the first version.
  lifecycle { ignore_changes = [filename, source_code_hash] }
}

resource "aws_apigatewayv2_api" "api" {
  name          = "${var.name}-api"
  protocol_type = "HTTP"
  cors_configuration {
    allow_origins = concat(local.origins, local.dev_origins)
    allow_methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    allow_headers = ["authorization", "content-type"]
    max_age       = 3600
  }
}

resource "aws_apigatewayv2_integration" "api" {
  api_id                 = aws_apigatewayv2_api.api.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.api.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "api" {
  api_id    = aws_apigatewayv2_api.api.id
  route_key = "$default"
  target    = "integrations/${aws_apigatewayv2_integration.api.id}"
}

resource "aws_apigatewayv2_stage" "api" {
  api_id      = aws_apigatewayv2_api.api.id
  name        = "$default"
  auto_deploy = true
  # A ceiling for the whole API, on top of the app's own per-nurse limits.
  default_route_settings {
    throttling_burst_limit = 40
    throttling_rate_limit  = 20
  }
}

resource "aws_lambda_permission" "api" {
  statement_id  = "HttpApi"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.api.execution_arn}/*/*"
}

# A background job that fails has already saved its error for the app to show; running it
# again would only bill the AI twice.
resource "aws_lambda_function_event_invoke_config" "api" {
  function_name          = aws_lambda_function.api.function_name
  maximum_retry_attempts = 0
}
