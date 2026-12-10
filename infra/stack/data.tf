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

# The AI keys. Terraform creates them with the value "unset" and never reads or
# changes them again: you put the real keys in with the AWS CLI (README), so they
# never pass through Terraform state, GitHub or the app.
resource "aws_ssm_parameter" "key" {
  for_each = toset(["anthropic_api_key", "openai_api_key"])
  name     = "/${var.name}/${each.key}"
  type     = "SecureString"
  value    = "unset"
  lifecycle { ignore_changes = [value] }
}
