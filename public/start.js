const mobile = navigator.userAgentData?.mobile ||
  /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 0 && /Mobile/i.test(navigator.userAgent) && !/iPad/i.test(navigator.userAgent))

if (mobile) {
  await import('./app.js')
} else {
  document.querySelector('#app').outerHTML = `
    <main class="desktop">
      <img src="/assets/5224bfa44a8065d0.png" alt="">
      <h1>ПоМузеям доступен только на смартфонах</h1>
      <p>Откройте эту страницу на телефоне в той же сети Wi-Fi.</p>
    </main>`
}
