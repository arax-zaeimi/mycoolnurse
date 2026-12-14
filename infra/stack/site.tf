# The game and the admin dashboard: static files in a private S3 bucket, served by
# CloudFront. Only CloudFront can read the bucket (Origin Access Control).

resource "random_id" "suffix" {
  byte_length = 3
}

resource "aws_s3_bucket" "site" {
  bucket        = "${var.name}-site-${random_id.suffix.hex}"
  force_destroy = true # built files only: every deploy uploads them again
}

resource "aws_s3_bucket_public_access_block" "site" {
  bucket                  = aws_s3_bucket.site.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "site" {
  bucket = aws_s3_bucket.site.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = "${var.name}-site"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

resource "aws_cloudfront_response_headers_policy" "site" {
  name = "${var.name}-security"
  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      override                   = true
    }
    content_type_options { override = true }
    frame_options {
      frame_option = "DENY"
      override     = true
    }
    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
  }
}

resource "aws_cloudfront_distribution" "site" {
  enabled             = true
  comment             = "MyCoolNurse game and admin dashboard"
  default_root_object = "index.html"
  price_class         = "PriceClass_100" # North America and Europe edges: covers Canada
  http_version        = "http2and3"

  origin {
    origin_id                = "site"
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  default_cache_behavior {
    target_origin_id           = "site"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.optimized.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.site.id
  }

  aliases = var.custom_domain != "" ? [var.custom_domain] : []

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    cloudfront_default_certificate = var.custom_domain == ""
    acm_certificate_arn            = var.custom_domain != "" ? aws_acm_certificate_validation.site[0].certificate_arn : null
    ssl_support_method             = var.custom_domain != "" ? "sni-only" : null
    minimum_protocol_version       = var.custom_domain != "" ? "TLSv1.2_2021" : "TLSv1"
  }
}

# Certificate for the custom domain. CloudFront only takes certificates from us-east-1.
# The DNS is not in AWS: after the certificate is made, add the record from the
# certificate_validation output at the DNS host; the validation then finishes on its own.
resource "aws_acm_certificate" "site" {
  count             = var.custom_domain != "" ? 1 : 0
  provider          = aws.global
  domain_name       = var.custom_domain
  validation_method = "DNS"
  lifecycle { create_before_destroy = true }
}

resource "aws_acm_certificate_validation" "site" {
  count           = var.custom_domain != "" ? 1 : 0
  provider        = aws.global
  certificate_arn = aws_acm_certificate.site[0].arn
}

resource "aws_s3_bucket_policy" "site" {
  bucket = aws_s3_bucket.site.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "CloudFrontReadsSite"
      Effect    = "Allow"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Action    = "s3:GetObject"
      Resource  = "${aws_s3_bucket.site.arn}/*"
      Condition = { StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.site.arn } }
    }]
  })
}

locals {
  cloudfront_url = "https://${aws_cloudfront_distribution.site.domain_name}"
  site_url       = var.custom_domain != "" ? "https://${var.custom_domain}" : local.cloudfront_url
  # The CloudFront address keeps working, so it stays allowed next to the custom domain.
  origins     = distinct(concat([local.site_url, local.cloudfront_url], var.extra_origins))
  dev_origins = ["http://localhost:5173", "http://localhost:4173"]
}

# Tells the game where the API and the sign-in page are. Deploys skip this file,
# so it always matches the infrastructure.
resource "aws_s3_object" "config" {
  bucket        = aws_s3_bucket.site.id
  key           = "config.json"
  content_type  = "application/json"
  cache_control = "no-cache"
  content = jsonencode({
    apiUrl = aws_apigatewayv2_api.api.api_endpoint
    wsUrl  = "${aws_apigatewayv2_api.live.api_endpoint}/${aws_apigatewayv2_stage.live.name}"
    auth = {
      domain   = "${aws_cognito_user_pool_domain.main.domain}.auth.${var.region}.amazoncognito.com"
      clientId = aws_cognito_user_pool_client.app.id
      region   = var.region
      inApp    = true
    }
  })
}
