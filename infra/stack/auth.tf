# Nurse accounts: Cognito, email + password. Playing never requires an account; signing in
# only saves progress. The game signs in inside its own sheet (src/ui/signin.ts) straight
# against Cognito's API; the hosted sign-in page stays set up as a fallback for older builds.
# Codes (new account, forgotten password) come from Cognito's own sender: no email service to
# run, but capped at 50 emails a day. Past that, switch to SES (email.tf).

resource "aws_cognito_user_pool" "main" {
  name                     = var.name
  user_pool_tier           = "ESSENTIALS"
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]
  deletion_protection      = "ACTIVE"

  password_policy {
    # Kept simple for nurses on a phone keyboard; src/net/cognito.ts shows the same rule.
    minimum_length                   = 8
    require_lowercase                = false
    require_numbers                  = true
    require_symbols                  = false
    require_uppercase                = false
    temporary_password_validity_days = 7
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  admin_create_user_config {
    allow_admin_create_user_only = false
  }

  # The code a new nurse, or one who forgot their password, gets by email.
  verification_message_template {
    default_email_option = "CONFIRM_WITH_CODE"
    email_subject        = "Your MyCoolNurse code"
    email_message        = "Your MyCoolNurse code is {####}. If you didn't ask for it, you can ignore this email."
  }
}

resource "aws_cognito_user_group" "admin" {
  name         = "admin"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "Can open the admin dashboard"
}

resource "aws_cognito_user_pool_domain" "main" {
  domain                = "${var.name}-${random_id.suffix.hex}"
  user_pool_id          = aws_cognito_user_pool.main.id
  managed_login_version = 2
}

resource "aws_cognito_identity_provider" "google" {
  count         = var.google_client_id != "" ? 1 : 0
  user_pool_id  = aws_cognito_user_pool.main.id
  provider_name = "Google"
  provider_type = "Google"
  provider_details = {
    client_id        = var.google_client_id
    client_secret    = var.google_client_secret
    authorize_scopes = "openid email profile"
  }
  attribute_mapping = {
    email          = "email"
    email_verified = "email_verified"
    name           = "name"
  }
}

# A public client (no secret). The game sends the email and password to Cognito over HTTPS
# (USER_PASSWORD_AUTH); the hosted page uses the authorization code + PKCE flow.
resource "aws_cognito_user_pool_client" "app" {
  name                                 = "${var.name}-web"
  user_pool_id                         = aws_cognito_user_pool.main.id
  generate_secret                      = false
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_scopes                 = ["openid", "email", "profile"]
  supported_identity_providers         = concat(["COGNITO"], aws_cognito_identity_provider.google[*].provider_name)
  explicit_auth_flows                  = ["ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_PASSWORD_AUTH"]
  prevent_user_existence_errors        = "ENABLED"
  enable_token_revocation              = true

  access_token_validity  = 1
  id_token_validity      = 1
  refresh_token_validity = 30
  token_validity_units {
    access_token  = "hours"
    id_token      = "hours"
    refresh_token = "days"
  }

  callback_urls = flatten([for o in concat(local.origins, local.dev_origins) : ["${o}/", "${o}/index.html", "${o}/console.html"]])
  logout_urls   = flatten([for o in concat(local.origins, local.dev_origins) : ["${o}/", "${o}/index.html", "${o}/console.html"]])
}

resource "aws_cognito_managed_login_branding" "app" {
  user_pool_id                = aws_cognito_user_pool.main.id
  client_id                   = aws_cognito_user_pool_client.app.id
  use_cognito_provided_values = true
}
