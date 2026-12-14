variable "region" {
  type    = string
  default = "ca-central-1"
}

variable "name" {
  description = "Prefix for every resource name."
  type        = string
  default     = "mycoolnurse"
}

variable "github_owner" {
  type    = string
  default = "arax-zaeimi"
}

variable "github_repo" {
  type    = string
  default = "mycoolnurse"
}

variable "manage_github" {
  description = "Write the deploy settings (role, bucket, distribution, function) as GitHub Actions variables."
  type        = bool
  default     = true
}

variable "create_oidc_provider" {
  description = "Create the account's GitHub OIDC provider. Leave false if the account already has one (an account can only have one)."
  type        = bool
  default     = false
}

variable "budget_email" {
  description = "Email for the monthly cost alarm. Empty means no alarm."
  type        = string
  default     = ""
}

variable "budget_usd" {
  description = "Monthly spend (USD) for the whole AWS account that triggers the alarm email. AI provider bills are separate."
  type        = number
  default     = 15
}

variable "google_client_id" {
  description = "Optional Google sign-in. Leave empty to offer email sign-in only."
  type        = string
  default     = ""
}

variable "google_client_secret" {
  type      = string
  default   = ""
  sensitive = true
}

variable "extra_origins" {
  description = "More web origins allowed to call the API and to sign in (for example a custom domain)."
  type        = list(string)
  default     = []
}

variable "custom_domain" {
  description = "Host name to serve the game on, for example mycoolnurse.zaeimi.dev. Set it to an empty string to keep only the CloudFront address. The DNS lives outside AWS, so see the README for the two-step set-up."
  type        = string
  default     = "mycoolnurse.zaeimi.dev"
}
