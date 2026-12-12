export const esc = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
export const known = value => typeof value === 'number' && Number.isFinite(value);
export const blank = '<span class="missing" aria-label="Unavailable">—</span>';
export const number = (value, digits = 0) => known(value) ?
  value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(/^-/, '−') : blank;
const groupDigits = new Intl.NumberFormat('en-US');
const fixedPair = amount => String(amount).padStart(2, '0');

export function formatUsd(value, { signed = false, exact = false } = {}) {
  if (typeof value !== 'bigint' && !Number.isSafeInteger(value)) return null;
  const cents = BigInt(value);
  const absolute = cents < 0n ? -cents : cents;
  const sign = cents < 0n ? '−' : signed && cents > 0n ? '+' : '';
  if (exact || absolute < 1_000_000n) {
    return `${sign}$${groupDigits.format(absolute / 100n)}.${fixedPair(absolute % 100n)}`;
  }
  const hundredthsOfMillion = (absolute + 500_000n) / 1_000_000n;
  return `${sign}$${groupDigits.format(hundredthsOfMillion / 100n)}.${fixedPair(hundredthsOfMillion % 100n)}M`;
}

export const money = (cents, options) => formatUsd(cents,options) ?? blank;
export const sv = cents => '<span class="amount ' + (cents > 0 ? 'positive' : cents < 0 ? 'negative' : '') + '">' +
  money(cents, { signed: true }) + '</span>';
export const date = value => {
  const slice = String(value ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slice)) return 'Unknown date';
  return new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(slice + 'T00:00:00Z'));
};
export const text = value => value == null || value === '' ? blank : esc(value);
const names = {
  FREE_AGENT_WITHOUT_SIGNED_RIGHT: 'Unsigned free agent',
  DATED_MILB_AFFILIATION: 'Dated farm affiliation · no prospect estimate',
  ORGANIZATION_OR_SIGNING_UNVERIFIED: 'Current affiliation or signing unverified',
  QUALIFIED_SIGNED_SERVICE_RIGHT_MISSING: 'Verified MLB signed service right unavailable',
  UNEARNED_PERFORMANCE_INCENTIVES_FULL_COST_UNRESOLVED: 'Complete cost pending · unearned performance bonuses',
  PLAYER_OPT_OUT_AND_LATER_PRODUCT_WAR_MISSING: 'Later product WAR and player opt-out resolution pending',
  WHOLE_CONTRACT_ONLY_POOLED_CASH: 'See complete contract SV · cash is not allocated by service year',
  LATER_OPTION_BRANCH_AND_BUYOUT_UNRESOLVED: 'Later option and buyout terms remain open',
  LOW_CONFIDENCE_LONG_TERM_WAR: 'Includes low-confidence long-term WAR',
  TRADE_ASSIGNMENT_BONUS_PAYMENT_UNVERIFIED: 'Trade assignment bonus trigger, payer or balance still unverified',
  SIGNED_BASE_ONLY: 'Base salary estimate · other terms pending',
  ALLOCATED_SERVICE_CASH_ONLY: 'Separately dated cash in complete term only',
  MUTUAL_OPTION_BUYOUT_TRIGGER_AND_DATE_UNVERIFIED: 'Buyout trigger and payment date unresolved',
  ASSIGNMENT_BONUS_AND_PRIOR_DEFERRED_SHARE_UNRESOLVED: 'Assignment bonus and earlier deferred share unresolved',
  AWARD_ESCALATOR_AMOUNT_AND_STACKING_UNVERIFIED: 'Earned award escalators still under review',
  SIGNING_BONUS_BALANCE_AND_DATE_UNVERIFIED: 'Signing bonus balance and payment date unresolved',
  SIGNING_AND_OPTION_CASH_DATES_UNVERIFIED: 'Signing or option payment dates unresolved',
  OPTION_BUYOUT_DATE_UNVERIFIED: 'Option buyout payment date unresolved',
  OPTION_AND_ESCALATOR_SETTLEMENT_UNVERIFIED: 'Option or salary escalator unresolved',
  SV_UNAVAILABLE_FOR_SERVICE_YEAR: 'No qualifying MLB estimate for this service year',
  QUALIFIED_SIGNED_COST_MISSING: 'Qualifying signed cost unavailable',
  CONFLICTING_DATED_RIGHTS_EVIDENCE: 'Conflicting dated rights evidence',
  POST_FA_MLB_SIGNING_USE_SERVICE_YEAR: 'MLB signing on record · use service-year eligibility',
  PIPELINE_OVERALL_GRADE_NOT_OBSERVED: 'No published Overall grade',
  PRODUCT_ACCEPTED: 'Product', RESEARCH_ONLY: 'Research', UNAVAILABLE: 'Unavailable',
  ESTIMATED_SV_BOUNDED: 'Qualified estimate', CONDITIONAL: 'Conditional', UNKNOWN: 'Unknown',
  COMPLETE: 'Complete', CONDITIONAL_COMPLETE: 'Conditional complete', PARTIAL: 'Partial',
  INCOMPLETE: 'Incomplete', NOT_APPLICABLE: 'Not applicable', VERIFIED: 'Verified',
  ENDED: 'Rookie control ended', FREE_AGENT: 'Free agent',
  DOCUMENTED_UNDER_LEGACY_RULES: 'Documented under legacy rules',
  CONDITIONAL_DOCUMENTED_LEGACY: 'Conditional · legacy rules', DOCUMENTED_LEGACY: 'Legacy-rule evidence',
  PROJECTED_SERVICE_TIME: 'Projected service time', CONDITIONAL_COHORT: 'Conditional cohort',
  '2026_OFFSEASON_COHORT_REFERENCE_DAY_UNSPECIFIED': '2026 offseason cohort · reference date unknown',
  '2025_SEASON_END': 'Source reference · end of 2025 season',
  CONTINUED_TENDER_LEGACY_RULES: 'Continued tender · legacy rules',
  MISSING_QUALIFIED_COST: 'Qualified cost missing', MISSING_QUALIFIED_WAR: 'Qualified WAR missing',
  NO_QUALIFIED_2026_ORIGIN_INPUT: 'Qualified 2026 input missing',
  RESEARCH_WAR_ONLY: 'Research WAR only · excluded from default SV', UNSIGNED_FREE_AGENT: 'Unsigned free agent',
  TERMINAL_OR_RIGHTS_NOT_ESTABLISHED: 'Full term or team rights unconfirmed',
  MISSING_WAR_OR_COST_FOR_REQUIRED_YEARS: 'Required years lack qualifying WAR or costs',
  GUARANTEED_SALARY_ESTIMATE: 'Contract cost estimate',
  MISSING_GUARANTEED_YEARS_OR_PAYER: 'Missing verified guaranteed service years or club assignment',
  MISSING_GUARANTEED_SERVICE_PAYER_OR_ADMISSION: 'Missing verified service right or club assignment',
  WHOLE_CONTRACT_SCOPE_NEEDS_SEPARATE_REVIEW: 'Complete contract scope needs separate review',
  NO_RECONCILED_REMAINING_TOTAL_OR_ORIGINAL_GUARANTEE: 'Missing a reconciled guarantee amount or guaranteed term',
  LOCKOUT_UNALLOCATED_GUARANTEED_CASH: 'Unallocated guaranteed cash',
  LOCKOUT_GUARANTEE_OR_OPTION_UNRESOLVED: 'Guarantee or option terms remain unresolved',
  LOCKOUT_UNDATED_GUARANTEED_CASH: 'A guaranteed payment date or outstanding balance is unavailable',
  LOCKOUT_SERVICE_YEAR_COST_UNALLOCATED_OR_INCOMPLETE: 'Service-year cash allocation is incomplete',
  LOCKOUT_COMPLETE_COST_OR_WAR_UNAVAILABLE: 'Complete contract cost or qualified WAR is unavailable',
  LOCKOUT_REMAINING_TEAM_SERVICE_NOT_REVALIDATED: 'Remaining team-service endpoint is unverified for the updated contract',
  LOCKOUT_DFA_OR_CONFLICT: 'DFA status frozen or current rights unconfirmed',
  NO_ADMITTED_ANNUAL_SV: 'No qualifying annual SV in this scope',
  CONTROL_PATH_SALARY_OR_PRODUCT_WAR_GAP: 'Control path lacks qualifying salary or WAR',
  SUCCESSOR_CBA_OR_RETENTION_UNCONFIRMED: 'Future labor rules or retention unconfirmed',
  PROJECTED_PRE_ARBITRATION: 'Projected pre-arbitration pay',
  PROJECTED_ARBITRATION: 'Projected arbitration pay',
  VERIFIED_FUTURE_TEAM_COST: 'Verified signed team cost',
  UNKNOWN_COST: 'Cost unavailable',
  NON_40MAN_ORG_DEPTH_OR_MILB: 'Outside the MLB 40-man roster',
  SERVICE_TIME_OR_SUPER_TWO_UNRESOLVED: 'Service time or Super Two unresolved',
  MLB_SIGNING_SCOPE_UNRESOLVED: 'Major League contract terms unresolved',
  OFFICIAL_40MAN_AND_DEBUT_UPPER_BOUND_2025: 'Official 40-man + debut upper bound',
  OFFICIAL_40MAN_AND_DEBUT_UPPER_BOUND_2026: 'Official 40-man + debut upper bound',
  DUAL_SOURCE_REPORTED_2026_SERVICE_INTERVAL: 'Reported service interval',
  PROJECTED_CONTROL: 'Projected control',
  SIGNED_COST: 'Signed cost',
  ARBITRATION_ELIGIBILITY_OR_SUPER_TWO_UNRESOLVED: 'Arbitration or Super Two eligibility unresolved',
  DFA_DISPOSITION_PENDING_CONTINUED_TENDER_SUSPENDED: 'DFA disposition pending',
};
export const label = value => names[value] ?? (typeof value === 'string' ?
  value.toLowerCase().replaceAll('_', ' ').replace(/^./, char => char.toUpperCase()) : 'Unknown');
export const pill = value => {
  const tone = ['PRODUCT_ACCEPTED','VERIFIED','COMPLETE','ESTIMATED_SV_BOUNDED'].includes(value) ? 'green' :
    ['RESEARCH_ONLY','CONDITIONAL','CONDITIONAL_COMPLETE','PARTIAL','LOW_CONFIDENCE_LONG_TERM_WAR'].includes(value) ? 'amber' : 'muted';
  return '<span class="pill ' + tone + '">' + esc(label(value)) + '</span>';
};
const paths = {
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  players:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 5a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2"/>',
  rankings:'<path d="M3 20h18M6 16v-5m6 5V4m6 12V8"/>',
  teams:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  compare:'<path d="M12 4v16m-6 0h12M4 8h16M7 8l-4 7h8L7 8Zm10 0-4 7h8l-4-7Z"/>',
  trade:'<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>',
  cash:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6.5 12h.01m11 0h.01"/>',
  methodology:'<path d="M6 3h10a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 15a2 2 0 0 1 2-2h12m-10-8h6m-6 4h5"/>',
  search:'<circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4 4"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  external:'<path d="M8 16 17 7m-7 0h7v7"/>',
  left:'<path d="m14 6-6 6 6 6"/>',
  right:'<path d="m10 6 6 6-6 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  filter:'<path d="M3 6h18M6 12h12m-9 6h6"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  trend:'<path d="m3 17 6-6 4 4 8-9m-6 0h6v6"/>',
  calendar:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 3v6m8-6v6M4 11h16"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
};
export const icon = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[key] ?? paths.info) + '</svg>';
export const PROJ_WAR = 'Proj. WAR';
export const routes = [['/','Overview','overview'],['/players','Players','players'],['/rankings','Rankings','rankings'],['/prospects','Prospects','players'],['/teams','Teams','teams'],['/compare','Compare','compare'],['/trade','Trade Simulator','trade'],['/methodology','Methodology','methodology']];
export const products = {
  PROJECTED_CONTROL_ANNUAL_SV: {scenario:'PROJECTED_CONTROL',scope:'ANNUAL'},
  SIGNED_COST_FIXED_2_SV: {scenario:'SIGNED_COST',scope:'FIXED_HORIZON',end:2028},
  SIGNED_COST_FIXED_3_SV: {scenario:'SIGNED_COST',scope:'FIXED_HORIZON',end:2029},
  PROJECTED_CONTROL_FIXED_2_SV: {scenario:'PROJECTED_CONTROL',scope:'FIXED_HORIZON',end:2028},
  PROJECTED_CONTROL_FIXED_3_SV: {scenario:'PROJECTED_CONTROL',scope:'FIXED_HORIZON',end:2029},
  PROJECTED_CONTROL_COMPLETE_SV: {scenario:'PROJECTED_CONTROL',scope:'COMPLETE_REMAINING'},
  PROJECTED_CONTROL_PARTIAL_SV: {scenario:'PROJECTED_CONTROL',scope:'PARTIAL'},
};
export const scopes = {
  ANNUAL_GUARANTEE_SV: {name:'Annual SV · estimated salary allowed',annual:true,desc:'Uses the selected service year. Base salary, cost used for SV and the club share are shown separately. Verified values have priority.'},
  COMPLETE_GUARANTEE_SV: {name:'Complete contract SV · estimated salary allowed',desc:'Uses each contract’s remaining guaranteed years and the valuation-date club obligations. Verified contract values have priority. Some estimates use gross contract salary where the club share is unverified. Trade terms can change who pays.'},
  ANNUAL_ESTIMATED_SV: {name:'Signed-cost annual SV', annual:true, desc:'Eligible signed service and disclosed qualifying team costs for the selected year.'},
  PROJECTED_CONTROL_ANNUAL_SV: {name:'Projected-control annual SV', annual:true, desc:'Conditional on continued tender, full service accrual and legacy labor rules. Wages may be projected.'},
  SIGNED_COST_FIXED_2_SV: {name:'Signed cost · 2027–28', period:'2027–28 fixed horizon', desc:'Two-year window. Each season requires qualified WAR, signed service and disclosed cost.'},
  SIGNED_COST_FIXED_3_SV: {name:'Signed cost · 2027–29', period:'2027–29 fixed horizon', desc:'Three-year window. Each season requires qualified WAR, signed service and disclosed cost.'},
  PROJECTED_CONTROL_FIXED_2_SV: {name:'Projected control · 2027–28', period:'2027–28 fixed horizon', desc:'Two-year window conditional on retention, full service accrual and legacy rules. Every year must qualify.'},
  PROJECTED_CONTROL_FIXED_3_SV: {name:'Projected control · 2027–29', period:'2027–29 fixed horizon', desc:'Three-year window conditional on retention, full service accrual and legacy rules. Not a full remaining-term estimate.'},
  PROJECTED_CONTROL_COMPLETE_SV: {name:'Complete projected-control SV', desc:'All remaining eligible service years under continued tender and legacy rules. Endpoints may differ by player.'},
  PROJECTED_CONTROL_PARTIAL_SV: {name:'Partial projected-control SV', desc:'Only eligible covered years under continued tender and legacy rules. Players may have different covered seasons.'},
  TOTAL_REMAINING_TEAM_SERVICE_SV: {name:'Complete team-service SV', desc:'Values all remaining eligible team rights, including signed service and controlled years. Each year counts once.'},
  REMAINING_SIGNED_CONTRACT_SV: {name:'Complete signed-contract SV', desc:'Values all remaining signed, guaranteed service years. Complete contract SV uses the current club’s payment obligations as of the valuation date. Who pays after a trade depends on the trade terms.'},
  PARTIAL_HORIZON_SV: {name:'Partial team-service SV', desc:'Adds only qualifying years. The years covered can differ by player.'},
  REMAINING_ROOKIE_CONTROL_SV: {name:'Confirmed rookie-control SV', desc:'Complete and confirmed rookie-control years.'},
  CONDITIONAL_CONTINUED_TENDER_ROOKIE_CONTROL_SV: {name:'Continued-tender SV', desc:'Complete conditional rookie-control scenario under legacy rules.'},
  CONDITIONAL_ESTIMATED_SV: {name:'Legacy annual tender SV', annual:true, desc:'The prior annual tender endpoint is retained as a separate compatibility view. Select Projected-control annual SV for the reconciled product.'},
  WAR: {name:PROJ_WAR, annual:true, desc:'Projected wins above replacement admitted to the product.'},
  GUARANTEED_BASE_SALARY: {name:'Guaranteed base salary', annual:true, desc:'Signed base salary for the selected service year, before discounting.'},
};
export const legacyValueFields = {
  TOTAL_REMAINING_TEAM_SERVICE_SV:'total_remaining_team_service_sv',
  REMAINING_SIGNED_CONTRACT_SV:'remaining_signed_contract_sv',
  PARTIAL_HORIZON_SV:'partial_horizon_sv',
  CONDITIONAL_CONTINUED_TENDER_ROOKIE_CONTROL_SV:'conditional_continued_tender_rookie_control_sv',
};
export const valuationChoices = ['TOTAL_REMAINING_TEAM_SERVICE_SV','ANNUAL_ESTIMATED_SV','ANNUAL_GUARANTEE_SV','COMPLETE_GUARANTEE_SV',
  ...Object.keys(products), ...Object.keys(legacyValueFields).filter(key => key !== 'TOTAL_REMAINING_TEAM_SERVICE_SV')];

export function valuationChoice(valuation, key, year) {
  if (key === 'ANNUAL_GUARANTEE_SV' || key === 'COMPLETE_GUARANTEE_SV') {
    const g = valuation.guarantee_salary_estimate;
    const row = key === 'ANNUAL_GUARANTEE_SV' ? g?.annual?.[year] : g?.term;
    return row && {...row,amount_cents:row.mlb_amount_cents ?? (row.trade_valuation_basis === 'M17_MLB_SV_PRIMARY' ? row.trade_value_cents : null),
      quality:row.salary_estimate_used ? 'GUARANTEED_SALARY_ESTIMATE' : row.value_quality};
  }
  if (key === 'ANNUAL_ESTIMATED_SV') return valuation.annual_sv.find(row => row.service_year === year);
  const product = products[key];
  if (!product) return valuation[legacyValueFields[key]];
  const {annual = [],scopes: productScopes = []} = valuation.sv_products ?? {};
  return (product.scope === 'ANNUAL' ? annual : productScopes).find(row => row.scenario === product.scenario &&
    (product.scope === 'ANNUAL' ? row.service_year === year :
      row.scope === product.scope && (!product.end || row.end_year === product.end)));
}
export const scopeFields = [
  ['total_remaining_team_service_sv','Complete team service'],['remaining_signed_contract_sv','Complete signed contract'],
  ['partial_horizon_sv','Partial team service'],['remaining_rookie_control_sv','Confirmed rookie control'],
  ['conditional_continued_tender_rookie_control_sv','Continued-tender rookie control'],
];
export function query(params = {}) {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value != null && value !== '') result.set(key, value);
  return result.size ? '?' + result : '';
}
export const playerURL = id => '/players/' + encodeURIComponent(id);
export const teamURL = id => '/teams/' + encodeURIComponent(id);
export function teamMark(id, abbr) {
  const hasTeam = /^\d{1,4}$/.test(String(id ?? ''));
  return `<span class="team-mark" aria-hidden="true"><span>${esc(abbr || '—')}</span>${hasTeam ?
    `<img data-team-logo hidden src="/assets/team-logos/${id}.svg" alt="" width="32" height="32" referrerpolicy="no-referrer">` : ''}</span>`;
}
export const playerLink = (id, name) => '<a class="player-link" href="' + playerURL(id) + '">' + esc(name) + '</a>';
export const arrow = '<span aria-hidden="true">' + icon('arrow') + '</span>';
export const empty = (heading, description, extra = '') => '<div class="empty"><span class="empty-icon">' + icon('info') +
  '</span><h3>' + esc(heading) + '</h3><p>' + esc(description) + '</p>' + extra + '</div>';
export const panelTitle = (title, hint = '', action = '') => '<div class="panel-head"><div><h2>' + esc(title) + '</h2>' +
  (hint ? '<p>' + esc(hint) + '</p>' : '') + '</div>' + action + '</div>';
export const action = (href, name, style = 'secondary') => '<a class="button ' + style + '" href="' + esc(href) + '">' + esc(name) + arrow + '</a>';
export const select = (name, options, value, title) => '<select name="' + esc(name) + '" aria-label="' + esc(title) + '">' +
  options.map(([key, caption]) => '<option value="' + esc(key) + '"' + (String(key) === String(value) ? ' selected' : '') + '>' + esc(caption) + '</option>').join('') + '</select>';
export const YEARS = [2027, 2028, 2029, 2030, 2031, 2032];
export const yearOptions = YEARS.map(year => [year, String(year)]);
export function tableFrame(table, caption, className = '') {
  return `<div class="table-frame ${className}"><p class="scroll-hint" hidden>${icon('left')}${icon('right')}
    <span>Scroll sideways to see more columns.</span></p><div class="table-scroll" tabindex="0" role="region" aria-label="${esc(caption)}">${table}</div></div>`;
}

export function dataTable(columns, rows, caption, {className = '', rowHeaders = false} = {}) {
  const table = '<table><thead><tr>' + columns.map(col => '<th scope="col">' + esc(col) + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(row => '<tr>' + row.map((cell,index) => rowHeaders && index === 0 ? '<th scope="row">' + cell + '</th>' : '<td>' + cell + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  return tableFrame(table,caption,className);
}
export const evidence = input => {
  const items = Array.isArray(input) ? input : [input];
  const links = [...new Set(items.flatMap(item => typeof item === 'string' ? item.split('|').map(v => v.trim()) : [])
    .filter(item => /^https?:\/\/[^\s]+$/i.test(item)))];
  if (!links.length) return blank;
  return links.map(url => '<a class="source" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
    esc(new URL(url).hostname.replace(/^www\./, '')) + icon('external') + '</a>').join(' ');
};
export const detailList = (name, html) => '<details class="audit-detail"><summary>' + esc(name) + '</summary>' + html + '</details>';

export function tierWatch(valuation) {
  const rows = valuation?.tier_sensitivity ?? [];
  if (!rows.length) return '';
  const detail = rows.map(row => row.service_year + ': ' + number(row.project_war,2)
    + ' projected WAR, near the ' + row.threshold_war + ' WAR cutoff ($'
    + row.upper_rate_usd_per_war / 1e6 + 'M per WAR above the cutoff)').join(' · ');
  return '<span class="tier-watch" data-tier-watch title="' + esc(detail)
    + '" aria-label="' + esc('Near a WAR pricing tier. ' + detail) + '">Near WAR pricing tier · '
    + esc(rows.map(row => row.service_year).join(', ')) + '</span>';
}
