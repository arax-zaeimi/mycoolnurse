output "site_url" {
  description = "The game. The admin console is at /console.html."
  value       = local.site_url
}

output "admin_url" { value = "${local.site_url}/console.html" }
output "api_url" { value = aws_apigatewayv2_api.api.api_endpoint }
output "ws_url" { value = "${aws_apigatewayv2_api.live.api_endpoint}/${aws_apigatewayv2_stage.live.name}" }
output "user_pool_id" { value = aws_cognito_user_pool.main.id }
output "site_bucket" { value = aws_s3_bucket.site.bucket }
output "distribution_id" { value = aws_cloudfront_distribution.site.id }
output "api_function" { value = aws_lambda_function.api.function_name }
output "deploy_role_arn" { value = aws_iam_role.deploy.arn }
output "key_parameters" { value = [for k in local.key_names : "/${var.name}/${k}"] }

output "certificate_validation" {
  description = "Add this CNAME at the DNS host (DNS only, not proxied) so the certificate can be issued."
  value = var.custom_domain == "" ? null : [for o in aws_acm_certificate.site[0].domain_validation_options : {
    type  = o.resource_record_type
    name  = o.resource_record_name
    value = o.resource_record_value
  }]
}
