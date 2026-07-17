const timeshiftButton = document.querySelector('#timeshiftButton');
const patchButton = document.querySelector('#patchButton');
const verifyButton = document.querySelector('#verifyButton');
const deployButton = document.querySelector('#deployButton');
const timeshiftPanel = document.querySelector('#timeshiftPanel');
const patchPanel = document.querySelector('#patchPanel');
const toast = document.querySelector('#toast');
const healthValue = document.querySelector('#healthValue');
const healthBar = document.querySelector('#healthBar');
const verifyText = document.querySelector('#verifyText');

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.setTimeout(() => toast.classList.remove('show'), 2800);
}

timeshiftButton.addEventListener('click', () => {
  timeshiftPanel.classList.remove('hidden');
  timeshiftPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  showToast('TimeShift built an alternate timeline from the observed evidence.');
});

patchButton.addEventListener('click', () => {
  patchPanel.classList.remove('hidden');
  patchPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  showToast('ProofPatch generated. Human approval is required before action.');
});

verifyButton.addEventListener('click', () => {
  verifyButton.disabled = true;
  verifyButton.textContent = 'Running tests…';
  verifyText.textContent = 'Running 2 targeted tests in the sandbox…';
  window.setTimeout(() => {
    verifyText.textContent = '2 targeted tests passed · patch is safe to review';
    verifyButton.textContent = 'Verified ✓';
    verifyButton.style.background = '#7ee4d0';
    showToast('Verification passed. The patch is ready for operator review.');
  }, 1200);
});

deployButton.addEventListener('click', () => {
  deployButton.disabled = true;
  deployButton.textContent = 'Deploying…';
  healthValue.textContent = 'REPLAYING';
  healthValue.style.color = '#7ee4d0';
  healthBar.style.width = '68%';
  window.setTimeout(() => {
    deployButton.textContent = 'Release replayed ✓';
    showToast('Demo release replayed. Incident evidence is ready for investigation.');
  }, 900);
});
