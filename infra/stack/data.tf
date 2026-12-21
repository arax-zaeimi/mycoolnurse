# One DynamoDB table holds settings, nurse progress, admin-added lessons, usage
# counts and rate-limit counters (those expire on their own through `ttl`).
resource "aws_dynamodb_table" "main" {
  name                        = var.name
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "pk"
  range_key                   = "sk"
  deletion_protection_enabled = true

  attribute {
    name = "pk"
    type = "S"
  }
  attribute {
    name = "sk"
    type = "S"
  }

  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  point_in_time_recovery { enabled = true }
  server_side_encryption { enabled = true }
}

# The AI keys and the Grafana connection: encrypted SSM parameters (SecureString), written by
# the deploy workflow from the repo's GitHub secrets ANTHROPIC_API_KEY, OPENAI_API_KEY,
# OTLP_ENDPOINT and OTLP_AUTH. Terraform only names them for the IAM policies and never
# manages them: a managed parameter's value would be read into Terraform state and plan files.
locals {
  key_names = ["anthropic_api_key", "openai_api_key", "otlp_endpoint", "otlp_auth"]
  key_arns  = [for k in local.key_names : "arn:aws:ssm:${var.region}:${data.aws_caller_identity.me.account_id}:parameter/${var.name}/${k}"]
}

data "aws_caller_identity" "me" {}

# Stops tracking the parameters Terraform used to create, without deleting them.
removed {
  from = aws_ssm_parameter.key
  lifecycle { destroy = false }
}
