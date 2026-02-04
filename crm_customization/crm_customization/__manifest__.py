{
    'name': 'CRM Customization',
    'version': '1.0.1',
    'category': 'Sales/CRM',
    'summary': 'Customize CRM with multicurrency support',
    'description': 'This module is used to customize the CRM multicurrency process in Odoo 18. Adds currency field to CRM leads and shows currency-wise totals in kanban view.',
    'author': 'Rashid Ali',
    'website': '',
    'license': 'LGPL-3',
    'depends': [
        'crm',
        'base',
        'sale',
    ],
    'data': [
        'views/crm_form_view.xml',
    ],
    'assets': {
        'web.assets_backend': [
            'crm_customization/static/src/css/crm_kanban.css',
            'crm_customization/static/src/js/crm_kanban_multi_currency.js',
        ],
    },
    'installable': True,
    'application': False,
    'auto_install': False,
}
