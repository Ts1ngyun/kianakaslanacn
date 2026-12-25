(() => {
  'use strict';
  const greeting = document.getElementById('time-greeting');
  function updateGreeting() {
    const hour = new Date().getHours();
    let message;
    if (hour < 5) message = '舰长，凌晨好。已经很晚啦，早点休息哦～';
    else if (hour < 9) message = '舰长，早上好！起得好早呀，我还没睡醒呢～';
    else if (hour < 11) message = '舰长，上午好！今天也一起打起精神吧～';
    else if (hour < 14) message = '舰长，中午好！记得好好吃饭，补充能量哦～';
    else if (hour < 18) message = '舰长，下午好！累了的话，就陪我休息一会儿吧～';
    else message = '舰长，晚上好。今天辛苦啦，记得早点休息哦～';
    greeting.textContent = message;
  }
  updateGreeting();
  // Use the visitor's local clock, refreshing across time periods and tab resumes.
  setInterval(updateGreeting, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateGreeting();
  });
  window.addEventListener('pageshow', updateGreeting);

  const toast = document.getElementById('wish-toast');
  const card = toast.querySelector('.wish-card');
  const text = document.getElementById('wish-text');
  const wishButton = document.getElementById('wish-button');
  let timer;
  const close = (restoreFocus = true) => {
    if (toast.hidden) return;
    toast.hidden = true;
    clearTimeout(timer);
    if (restoreFocus) wishButton.focus({ preventScroll: true });
  };
  const scheduleClose = () => {
    clearTimeout(timer);
    timer = setTimeout(() => close(false), 10000);
  };
  wishButton.addEventListener('click', () => {
    text.textContent = '琪亚娜祝你天天开心哦～';
    toast.hidden = false;
    // Leave enough time to enjoy the popup; hover/focus keeps it open.
    scheduleClose();
  });
  document.getElementById('close-wish').addEventListener('click', () => close(true));
  toast.addEventListener('click', event => {
    if (event.target === toast) close(true);
  });
  if (card) {
    card.addEventListener('mouseenter', () => clearTimeout(timer));
    card.addEventListener('focusin', () => clearTimeout(timer));
    card.addEventListener('mouseleave', () => { if (!card.matches(':focus-within') && !toast.hidden) scheduleClose(); });
    card.addEventListener('focusout', () => { if (!card.matches(':focus-within') && !toast.hidden) scheduleClose(); });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !toast.hidden) close(true);
  });
})();
