const form = document.querySelector('#careerForm');
const result = document.querySelector('#careerResult');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  result.textContent = '';
  result.classList.remove('error');
  try {
    const response = await fetch('/api/careers/applications', { method: 'POST', body: new FormData(form) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to submit your application.');
    form.reset();
    result.textContent = data.message;
  } catch (error) {
    result.textContent = error.message || 'Unable to submit your application. Please try again.';
    result.classList.add('error');
  } finally {
    button.disabled = false;
  }
});
