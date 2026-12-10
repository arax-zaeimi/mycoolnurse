terraform {
  required_version = ">= 1.10"

  required_providers {
    aws     = { source = "hashicorp/aws", version = "~> 6.0" }
    archive = { source = "hashicorp/archive", version = "~> 2.7" }
    random  = { source = "hashicorp/random", version = "~> 3.6" }
    github  = { source = "integrations/github", version = "~> 6.0" }
  }

  # bucket and region come from backend.hcl (see infra/README.md); state is locked with
  # S3's own lock file, so there is no DynamoDB lock table.
  backend "s3" {
    key          = "mycoolnurse/terraform.tfstate"
    use_lockfile = true
    encrypt      = true
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { app = "mycoolnurse", managed_by = "terraform" }
  }
}

# Budgets live in us-east-1 for billing purposes but work for the whole account.
provider "aws" {
  alias  = "global"
  region = "us-east-1"
  default_tags {
    tags = { app = "mycoolnurse", managed_by = "terraform" }
  }
}

# Writes the deploy settings into the GitHub repo. Uses GITHUB_TOKEN
# (export GITHUB_TOKEN=$(gh auth token) before plan/apply).
provider "github" {
  owner = var.github_owner
}
