from odoo import api, fields, models

class CrmLeadInheritance(models.Model):
    _inherit = "crm.lead"

    # Keep company currency (optional)
    company_currency = fields.Many2one("res.currency", string='Currency', compute="_compute_company_currency", compute_sudo=True, store=True,readonly=False)

    sar_currency_id = fields.Many2one(
        "res.currency",
        default=lambda self: self._get_currency("base.SAR", "SAR"),
        readonly=True,
        store=True
    )
    aed_currency_id = fields.Many2one(
        "res.currency",
        default=lambda self: self._get_currency("base.AED", "AED"),
        readonly=True,
        store=True
    )
    usd_currency_id = fields.Many2one(
        "res.currency",
        default=lambda self: self._get_currency("base.USD", "USD"),
        readonly=True,
        store=True
    )

    # Per-currency buckets (Monetary so formatting looks right)
    expected_revenue_sar = fields.Monetary(
        string="Expected Revenue (SAR)",
        currency_field="sar_currency_id",
        compute="_compute_expected_revenue_currency_buckets",
        store=True,
    )
    expected_revenue_aed = fields.Monetary(
        string="Expected Revenue (AED)",
        currency_field="aed_currency_id",
        compute="_compute_expected_revenue_currency_buckets",
        store=True,
    )
    expected_revenue_usd = fields.Monetary(
        string="Expected Revenue (USD)",
        currency_field="usd_currency_id",
        compute="_compute_expected_revenue_currency_buckets",
        store=True,
    )

    @api.model
    def _get_currency(self, xmlid, code):
        cur = self.env.ref(xmlid, raise_if_not_found=False)
        if cur:
            return cur
        return self.env["res.currency"].search([("name", "=", code)], limit=1)

    @api.depends("expected_revenue", "company_currency")
    def _compute_expected_revenue_currency_buckets(self):
        sar = self._get_currency("base.SAR", "SAR")
        aed = self._get_currency("base.AED", "AED")
        usd = self._get_currency("base.USD", "USD")
        for lead in self:
            amt = lead.expected_revenue or 0.0
            cur = lead.company_currency
            lead.expected_revenue_sar = amt if (sar and cur and cur.id == sar.id) else 0.0
            lead.expected_revenue_aed = amt if (aed and cur and cur.id == aed.id) else 0.0
            lead.expected_revenue_usd = amt if (usd and cur and cur.id == usd.id) else 0.0