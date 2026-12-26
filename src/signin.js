let revision = 0;
export async function request(action, payload = {}) {
  try {
    const response = await fetch('/api', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({action, revision, ...payload})
    });
    const result = await response.json();
    if (result.success) revision = result.revision;
    return result;
  } catch {
    return {success:false, message:'Server unavailable. Start LandSentry with npm run dev.'};
  }
}
