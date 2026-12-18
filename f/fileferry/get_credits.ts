type Fileferry = { token: string };

export async function main(connection: Fileferry) {
  const token = connection?.token?.trim();
  if (!token || !/^[A-Za-z0-9_.-]+$/.test(token)) throw new Error('Enter a valid FileFerry upload token.');
  const response = await fetch('https://gateway.ephemeral-files.appcache.net/v1/files/quota', {
    headers: { 'X-Api-Key': token, Accept: 'application/json' },
    redirect: 'error', signal: AbortSignal.timeout(30000),
  }).catch(() => { throw new Error('Could not reach FileFerry.'); });
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error('FileFerry credit check failed (HTTP ' + response.status + '). Check your token and permissions.');
  }
  const result = await response.json().catch(() => null);
  if (result?.success !== true) throw new Error('FileFerry did not confirm the credit check.');
  const { remainingStorageByteDays, remainingBandwidthBytes } = result;
  for (const value of [remainingStorageByteDays, remainingBandwidthBytes]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid FileFerry credit balance.');
  }
  return { remainingStorageByteDays, remainingBandwidthBytes };
}
