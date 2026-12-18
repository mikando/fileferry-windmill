import { Buffer } from 'node:buffer';

export async function main() {
  const csv = [
    'region,orders,revenue_usd',
    'North,42,3150.00',
    'South,35,2625.00',
    'West,28,2100.00',
    'Total,105,7875.00',
  ].join('\r\n') + '\r\n';
  return { file: Buffer.from(csv).toString('base64'), fileName: 'sales-report.csv' };
}