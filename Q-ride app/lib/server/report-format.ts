/** Report serialisers. Cells starting with = + - @ are prefixed to block spreadsheet formula injection. */
type Row = Record<string, unknown>;

const safe = (v: unknown) => {
  const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
};

export function toCsv(rows: Row[]): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => { const s = safe(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n');
}

/** Excel 2003 XML spreadsheet: opens natively in Excel without a binary library. */
export function toExcelXml(rows: Row[], sheet: string): string {
  const x = (v: unknown) => safe(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const cell = (v: unknown) => `<Cell><Data ss:Type="${typeof v === 'number' ? 'Number' : 'String'}">${x(v)}</Data></Cell>`;
  return `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${x(sheet)}"><Table>`
    + `<Row>${cols.map(cell).join('')}</Row>` + rows.map(r => `<Row>${cols.map(c => cell(r[c])).join('')}</Row>`).join('') + '</Table></Worksheet></Workbook>';
}
