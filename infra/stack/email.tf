# ── Email: sign-in codes sent from the game's own domain through Amazon SES ──
# Cognito can send one-time sign-in codes only through SES. The domain is verified with
# Easy DKIM: three CNAME records at the DNS host (Cloudflare), listed by the `email_dns`
# output. A DMARC record is listed too, so mail providers trust the codes.
#
# Not used yet: sign-in emails come from Cognito's own sender (auth.tf), capped at 50 a day.
# To lift that cap, request SES production access (a short form in the SES console; a new
# account starts in the "sandbox": verified recipients only, 200 a day), then point the user
# pool's email_configuration at this identity.

variable "email_domain" {
  description = "Domain the sign-in emails come from. Empty = no SES set-up."
  type        = string
  default     = "mycoolnurse.zaeimi.dev"
}

resource "aws_sesv2_email_identity" "mail" {
  count          = var.email_domain != "" ? 1 : 0
  email_identity = var.email_domain
}

output "email_dns" {
  description = "Records to add at the DNS host (DNS only), for the email domain"
  value = var.email_domain == "" ? [] : concat(
    [for t in aws_sesv2_email_identity.mail[0].dkim_signing_attributes[0].tokens : {
      type  = "CNAME"
      name  = "${t}._domainkey.${var.email_domain}"
      value = "${t}.dkim.amazonses.com"
    }],
    [{ type = "TXT", name = "_dmarc.${var.email_domain}", value = "v=DMARC1; p=none;" }],
  )
}
