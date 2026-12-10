output "site_url" {
  description = "The game. The admin dashboard is at /admin.html."
  value       = local.site_url
}

output "admin_url" { value = "${local.site_url}/admin.html" }
output "api_url" { value = aws_apigatewayv2_api.api.api_endpoint }
output "user_pool_id" { value = aws_cognito_user_pool.main.id }
output "site_bucket" { value = aws_s3_bucket.site.bucket }
output "distribution_id" { value = aws_cloudfront_distribution.site.id }
output "api_function" { value = aws_lambda_function.api.function_name }
output "deploy_role_arn" { value = aws_iam_role.deploy.arn }
output "key_parameters" { value = [for p in aws_ssm_parameter.key : p.name] }
