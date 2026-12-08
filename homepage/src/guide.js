// Copy Code Block functionality
const copyBtn = document.getElementById('copy-btn');
const codeBlock = document.getElementById('code-block');

copyBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(codeBlock.innerText).then(() => {
    const originalText = copyBtn.innerText;
    copyBtn.innerText = 'Copied!';
    copyBtn.classList.remove('text-emerald-400', 'border-emerald-500/30', 'bg-emerald-500/10');
    copyBtn.classList.add('text-slate-950', 'bg-emerald-400', 'border-emerald-400');
    
    setTimeout(() => {
      copyBtn.innerText = originalText;
      copyBtn.classList.remove('text-slate-950', 'bg-emerald-400', 'border-emerald-400');
      copyBtn.classList.add('text-emerald-400', 'border-emerald-500/30', 'bg-emerald-500/10');
    }, 2000);
  });
});
