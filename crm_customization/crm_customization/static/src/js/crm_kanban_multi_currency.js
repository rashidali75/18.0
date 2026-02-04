/** @odoo-module **/

import { registry } from "@web/core/registry";
import { crmKanbanView } from "@crm/views/crm_kanban/crm_kanban_view";
import { CrmKanbanRenderer } from "@crm/views/crm_kanban/crm_kanban_renderer";
import { useService } from "@web/core/utils/hooks";
import { onWillStart, useState, onWillUpdateProps, onMounted, onPatched, onWillPatch } from "@odoo/owl";

// Extended Renderer to show dynamic currency totals with stage breakdown
class CrmMultiCurrencyKanbanRenderer extends CrmKanbanRenderer {
    setup() {
        super.setup();
        this.orm = useService("orm");
        
        // Use different name to avoid conflict with parent's this.state
        this.currencyState = useState({
            currencyTotals: {},      // { currency_name: total_amount }
            stageTotals: {},         // { stage_name: { currency_name: amount } }
            isLoading: true,
        });
        
        onWillStart(async () => {
            try {
                await this._loadCurrencyTotalsFromProps();
            } catch (error) {
                console.error("Error in onWillStart:", error);
            }
        });

        onWillUpdateProps(async (nextProps) => {
            try {
                await this._loadCurrencyTotalsFromProps(nextProps);
            } catch (error) {
                console.error("Error in onWillUpdateProps:", error);
            }
        });
        
        onWillPatch(() => {
            try {
                // Calculate from current props before patching
                this._calculateTotalsFromCurrentRecords();
            } catch (error) {
                console.error("Error in onWillPatch:", error);
            }
        });
        
        onMounted(() => {
            try {
                this._renderCurrencyHeader();
            } catch (error) {
                console.error("Error in onMounted:", error);
            }
        });
        
        onPatched(() => {
            try {
                this._renderCurrencyHeader();
            } catch (error) {
                console.error("Error in onPatched:", error);
            }
        });
    }

    _calculateTotalsFromCurrentRecords() {
        try {
            const currencyTotals = {};
            const stageTotals = {};
            
            // Get records from current props
            const list = this.props?.list;
            if (!list) return;
            
            // Process all records
            const processRecords = (records) => {
                if (!records) return;
                
                for (const record of records) {
                    const revenue = record.data?.expected_revenue || 0;
                    if (revenue <= 0) continue;
                    
                    // Get currency name
                    const currencyData = record.data?.company_currency;
                    const currencyName = currencyData ? (Array.isArray(currencyData) ? currencyData[1] : currencyData) : 'Unknown';
                    
                    // Get stage name
                    const stageData = record.data?.stage_id;
                    const stageName = stageData ? (Array.isArray(stageData) ? stageData[1] : stageData) : 'No Stage';
                    
                    // Update overall currency totals
                    if (!currencyTotals[currencyName]) {
                        currencyTotals[currencyName] = 0;
                    }
                    currencyTotals[currencyName] += revenue;
                    
                    // Update stage-wise currency totals
                    if (!stageTotals[stageName]) {
                        stageTotals[stageName] = {};
                    }
                    if (!stageTotals[stageName][currencyName]) {
                        stageTotals[stageName][currencyName] = 0;
                    }
                    stageTotals[stageName][currencyName] += revenue;
                }
            };
            
            // Process grouped or ungrouped records
            if (list.isGrouped && list.groups) {
                for (const group of list.groups) {
                    if (group.list && group.list.records) {
                        processRecords(group.list.records);
                    }
                }
            } else if (list.records) {
                processRecords(list.records);
            }
            
            this.currencyState.currencyTotals = currencyTotals;
            this.currencyState.stageTotals = stageTotals;
            this.currencyState.isLoading = false;
            
        } catch (error) {
            console.error("Error calculating totals from records:", error);
        }
    }

    async _loadCurrencyTotalsFromProps(props) {
        try {
            // First try to calculate from current records (faster)
            this._calculateTotalsFromCurrentRecords();
            
        } catch (error) {
            console.error("Error loading currency totals:", error);
            this.currencyState.isLoading = false;
        }
    }

    async _loadCurrencyTotals() {
        // This method is kept for backward compatibility but now uses the faster method
        this._calculateTotalsFromCurrentRecords();
    }
    
    
    _renderCurrencyHeader() {
        try {
            // Use the rootRef from parent class
            const rootEl = this.rootRef?.el;
            if (!rootEl || !rootEl.parentElement) return;
            
            // Remove existing header if any
            const existing = rootEl.parentElement.querySelector('.crm-currency-totals-header');
            if (existing) {
                existing.remove();
            }
            
            const currencyKeys = Object.keys(this.currencyState.currencyTotals || {});
            if (currencyKeys.length === 0) return;
            
            // Create main container
            const headerDiv = document.createElement('div');
            headerDiv.className = 'crm-currency-totals-header w-100 border-bottom';
            
            // Overall totals section
            const overallSection = document.createElement('div');
            overallSection.className = 'd-flex justify-content-center gap-3 p-2 bg-light flex-wrap align-items-center';
            overallSection.innerHTML = '<strong class="me-2 text-muted">Overall Totals:</strong>';
            
            // Color palette for different currencies
            const colorPalette = ['bg-white', 'bg-white', 'bg-white text-dark', 'bg-white', 'bg-white', 'bg-white'];
            
            currencyKeys.forEach((currency, index) => {
                const value = this.currencyState.currencyTotals[currency];
                const bgClass = colorPalette[index % colorPalette.length];
                const badge = document.createElement('div');
                badge.className = `badge ${bgClass} fs-6 px-3 py-2 d-flex align-items-center gap-2`;
                badge.innerHTML = `<span class="fw-bold">${this._escapeHtml(currency)}:</span><span>${this._formatCurrency(value)}</span>`;
                overallSection.appendChild(badge);
            });
            
            headerDiv.appendChild(overallSection);
            
            // Stage-wise breakdown section - Always visible (static/expanded)
            const stageKeys = Object.keys(this.currencyState.stageTotals || {});
            if (stageKeys.length > 0) {
                const stageSection = document.createElement('div');
                stageSection.className = 'd-flex flex-wrap justify-content-center gap-2 p-2 bg-white border-top';
                stageSection.style.cssText = 'display: flex !important; visibility: visible !important;';
                
                stageKeys.forEach((stageName) => {
                    const stageCurrencies = this.currencyState.stageTotals[stageName];
                    const currencyList = Object.keys(stageCurrencies || {});
                    
                    const stageCard = document.createElement('div');
                    stageCard.className = 'border rounded p-2 bg-white shadow-sm';
                    stageCard.style.cssText = 'min-width: 150px; font-size: 12px; display: block !important; opacity: 1 !important; border: 1px solid #dee2e6 !important;';
                    
                    let stageHtml = `<div class="fw-bold text-center text-primary border-bottom pb-1 mb-1" style="font-size: 13px;">${this._escapeHtml(stageName)}</div>`;
                    currencyList.forEach((curr) => {
                        const amount = stageCurrencies[curr];
                        stageHtml += `<div class="d-flex justify-content-between gap-2 mt-1"><span class="text-muted">${this._escapeHtml(curr)}:</span><span class="fw-bold text-success">${this._formatCurrency(amount)}</span></div>`;
                    });
                    
                    stageCard.innerHTML = stageHtml;
                    stageSection.appendChild(stageCard);
                });
                
                headerDiv.appendChild(stageSection);
            }
            
            // Insert before the kanban renderer
            rootEl.parentElement.insertBefore(headerDiv, rootEl);
        } catch (error) {
            console.error("Error rendering currency header:", error);
        }
    }

    _escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    _formatCurrency(value) {
        try {
            if (value >= 1000000) {
                return (value / 1000000).toFixed(2) + 'M';
            } else if (value >= 1000) {
                return (value / 1000).toFixed(1) + 'K';
            }
            return value.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
        } catch (error) {
            return '0.00';
        }
    }
}

// Register the custom view extending crm_kanban
export const crmMultiCurrencyKanbanView = {
    ...crmKanbanView,
    Renderer: CrmMultiCurrencyKanbanRenderer,
};

registry.category("views").add("crm_kanban", crmMultiCurrencyKanbanView, { force: true });


registry.category("views").add("crm_kanban", crmMultiCurrencyKanbanView, { force: true });


