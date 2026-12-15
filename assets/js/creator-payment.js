// Compiled from assets/ts/creator-payment.ts — do not edit directly.
// Unwired Creator Razorpay Payment UI/UX (TypeScript + HTML5 + CSS3)
// Wire Razorpay order creation & signature verification here later when keys are configured.

                                             
                                                                       
                                                                        

                                        
                    
                      
                       
                        
                         
                 
                     
                     
                 
                         
                       
 

                               
                    
                     
                                 
                      
                   
                     
                        
 

                                        
             
               
                 
                 
                 
                 
                
                 
                 
                          
    
 

                           
                                             
                                          
 

                      
               
              
                
                    
                 
                 
               
                   
                        
                                                                    
 

                         
                          
                            
                
                  
                   
                   
                   
                   
                  
                   
                   
                            
      
     
                        
                         
 

const DIALOG_ID = 'creatorPaymentDialog';
const pendingPaymentTimers = new WeakMap                     ();

function cancelPendingPayment(host             )       {
  const existing = pendingPaymentTimers.get(host);
  if (existing !== undefined) {
    window.clearTimeout(existing);
    pendingPaymentTimers.delete(host);
  }
}

function normalizeAssetUrl(raw         )         {
  const src = String(raw || '').trim();
  if (!src) return '/assets/images/craftified-icon.png';
  if (/^(https?:|data:|\/)/i.test(src)) return src;
  return '/' + src;
}

function getWindowAny()   
                                     
                          
                                      
  {
  return window                
                                       
                            
                                        
   ;
}

function escapeHtml(raw         )         {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(value        )         {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return '₹' + safe.toLocaleString('en-IN');
}

export function parseBudgetRupees(raw         , fallback = 850)         {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/,/g, '');
    const match = cleaned.match(/\d+/);
    if (match) {
      const parsed = Number(match[0]);
      if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
    }
  }
  return fallback;
}

export function calculateFees(baseRupees        , plan             )               {
  const baseTotal = Math.max(100, Math.round(Number.isFinite(baseRupees) ? baseRupees : 850));
  const dueNowBase = plan === 'deposit' ? Math.round(baseTotal * 0.5) : baseTotal;
  const remainingMilestoneBase = Math.max(0, baseTotal - dueNowBase);
  const platformFee = Math.max(5, Math.round(dueNowBase * 0.03));
  const gstOnFee = Math.max(1, Math.round(platformFee * 0.18));
  const payableNow = dueNowBase + platformFee + gstOnFee;
  const fullPlatformFee = Math.max(5, Math.round(baseTotal * 0.03));
  const fullGst = Math.max(1, Math.round(fullPlatformFee * 0.18));
  const totalWithFees = baseTotal + fullPlatformFee + fullGst;

  return {
    baseTotal,
    dueNowBase,
    remainingMilestoneBase,
    platformFee,
    gstOnFee,
    payableNow,
    totalWithFees,
  };
}

function buildPreviewQrSvg(seedText        )         {
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells           = [];
  const inFinder = (r        , c        )          => {
    const topLeft = r < 7 && c < 7;
    const topRight = r < 7 && c >= size - 7;
    const bottomLeft = r >= size - 7 && c < 7;
    return topLeft || topRight || bottomLeft;
  };

  const finderFilled = (r        , c        )          => {
    const lr = r >= size - 7 ? r - (size - 7) : r;
    const lc = c >= size - 7 ? c - (size - 7) : c;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let on = false;
      if (inFinder(r, c)) {
        on = finderFilled(r, c);
      } else {
        const bit = ((hash ^ (r * 31 + c * 17)) >>> ((r + c) % 16)) & 1;
        on = bit === 1;
      }
      if (on) {
        cells.push(`<rect x="${c}" y="${r}" width="1" height="1" rx="0.16"/>`);
      }
    }
  }

  return `<svg viewBox="-1 -1 ${size + 2} ${size + 2}" role="img" aria-label="Sample UPI QR code (unwired preview)" fill="currentColor">${cells.join('')}</svg>`;
}

function formatCardDigits(raw        )         {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function detectCardNetwork(digitsRaw        )         {
  const digits = digitsRaw.replace(/\D/g, '');
  if (!digits) return 'Card';
  if (digits.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  return 'Card';
}

function tabIcon(id                 )         {
  if (id === 'upi') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v7M14 20h3"/></svg>';
  }
  if (id === 'card') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><line x1="6" y1="15" x2="10" y2="15"/></svg>';
  }
  if (id === 'netbanking') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 10h18L12 3 3 10z"/><line x1="5" y1="10" x2="5" y2="19"/><line x1="10" y1="10" x2="10" y2="19"/><line x1="14" y1="10" x2="14" y2="19"/><line x1="19" y1="10" x2="19" y2="19"/><line x1="2" y1="19" x2="22" y2="19"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 7V4H5a2 2 0 0 0 0 4h15v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6"/><circle cx="16.5" cy="14" r="1.5"/></svg>';
}

                                            
                                         
                  
 

export function renderCreatorCheckout(
  host             ,
  initial                       ,
  options                                                = {}
)                            {
  const g = getWindowAny();
  cancelPendingPayment(host);
  const currentPayload                        = { ...initial };
  let plan              = initial.plan === 'deposit' ? 'deposit' : 'full';
  let activeMethod                  = 'upi';
  let outcome                  = 'idle';
  let upiApp = 'GPay';
  let upiId = 'studio.buyer@okicici';
  let cardDigits = '';
  let cardExpiry = '';
  let cardCvv = '';
  let cardName = g.KKState?.kk_user_name || '';
  let selectedBank = 'HDFC Bank';
  let selectedWallet = 'PhonePe Wallet';
  let validationError = '';
  const orderRef =
    'order_preview_' +
    Math.abs(
      Array.from(initial.creatorId + ':' + (initial.bookingId || 'direct')).reduce(
        (acc, ch) => (acc * 33 + ch.charCodeAt(0)) | 0,
        5381
      )
    )
      .toString(36)
      .slice(0, 8);
  let lastTxnRef = '';

  const avatar = normalizeAssetUrl(initial.creatorAvatar);

  function render()       {
    const fees = calculateFees(currentPayload.amount, plan);
    const fullFees = calculateFees(currentPayload.amount, 'full');
    const depositFees = calculateFees(currentPayload.amount, 'deposit');

    host.innerHTML = `
      <div class="cf-pay-widget" data-outcome="${outcome}">
        <header class="cf-pay-topbar">
          <div class="cf-pay-brand-row">
            <span class="cf-pay-rzp-mark">
              <svg class="cf-pay-rzp-bolt" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M14.5 2L4 14h7l-1.5 8L20 10h-7l1.5-8z"/>
              </svg>
              Razorpay × CRAFTIFIED
            </span>
            <div class="cf-pay-order-meta">
              <strong>${escapeHtml(initial.creatorName)}</strong>
              <span>Order ref · ${escapeHtml(orderRef)} · Secured checkout</span>
            </div>
          </div>
          <div class="cf-pay-top-actions">
            <span class="cf-pay-unwired-pill" title="Design preview only — Razorpay SDK is intentionally unwired">
              Unwired UI Preview
            </span>
            ${
              options.showClose
                ? '<button type="button" class="cf-pay-close" data-pay-close aria-label="Close payment window">×</button>'
                : ''
            }
          </div>
        </header>

        <div class="cf-pay-body">
          <aside class="cf-pay-summary" aria-label="Creator order summary">
            <div class="cf-pay-creator-card">
              <img src="${escapeHtml(avatar)}" alt="${escapeHtml(initial.creatorName)}">
              <div class="cf-pay-creator-copy">
                <div class="cf-pay-kicker">${escapeHtml(initial.requestKind || 'Creator commission')}</div>
                <h2>${escapeHtml(initial.creatorName)}</h2>
                <p>${escapeHtml(initial.creatorRole || 'Independent Studio Creator')}</p>
              </div>
            </div>

            ${
              initial.brief || initial.preferredDate
                ? `<div class="cf-pay-brief-box">
                    ${initial.brief ? `<div><strong>Project brief:</strong> ${escapeHtml(initial.brief)}</div>` : ''}
                    ${initial.preferredDate ? `<small>Target date · ${escapeHtml(initial.preferredDate)}</small>` : ''}
                  </div>`
                : ''
            }

            <fieldset class="cf-pay-plans">
              <legend>Creator payment schedule</legend>
              <label class="cf-pay-plan ${plan === 'full' ? 'is-selected' : ''}">
                <input type="radio" name="cfPayPlan" value="full" ${plan === 'full' ? 'checked' : ''}>
                <div>
                  <strong>Pay full upfront (100%)</strong>
                  <small>Single settlement released upon maker delivery confirmation.</small>
                </div>
                <span class="cf-pay-plan-amt" data-plan-amt="full">${formatInr(fullFees.payableNow)}</span>
              </label>
              <label class="cf-pay-plan ${plan === 'deposit' ? 'is-selected' : ''}">
                <input type="radio" name="cfPayPlan" value="deposit" ${plan === 'deposit' ? 'checked' : ''}>
                <div>
                  <strong>50% Deposit + 50% Milestone</strong>
                  <small>Pay 50% today to lock studio slot; remaining <span data-plan-rem="deposit">${formatInr(depositFees.remainingMilestoneBase)}</span> on proof approval.</small>
                </div>
                <span class="cf-pay-plan-amt" data-plan-amt="deposit">${formatInr(depositFees.payableNow)}</span>
              </label>
            </fieldset>

            <dl class="cf-pay-ledger">
              <div class="cf-pay-ledger-row">
                <dt>Creator work total</dt>
                <dd data-fee="base">${formatInr(fees.baseTotal)}</dd>
              </div>
              ${
                plan === 'deposit'
                  ? `<div class="cf-pay-ledger-row">
                      <dt>Due today (50% advance)</dt>
                      <dd data-fee="advance">${formatInr(fees.dueNowBase)}</dd>
                    </div>
                    <div class="cf-pay-ledger-row">
                      <dt>Milestone balance (held for delivery)</dt>
                      <dd data-fee="balance">${formatInr(fees.remainingMilestoneBase)}</dd>
                    </div>`
                  : ''
              }
              <div class="cf-pay-ledger-row">
                <dt>Craftified escrow & care fee (3%)</dt>
                <dd data-fee="platform">${formatInr(fees.platformFee)}</dd>
              </div>
              <div class="cf-pay-ledger-row">
                <dt>GST on platform fee (18%)</dt>
                <dd data-fee="gst">${formatInr(fees.gstOnFee)}</dd>
              </div>
              <div class="cf-pay-ledger-row is-total">
                <dt>Payable now</dt>
                <dd data-fee="total">${formatInr(fees.payableNow)}</dd>
              </div>
            </dl>
            <p class="cf-pay-milestone-hint" data-milestone-hint>
              ${
                plan === 'deposit'
                  ? `Only ${formatInr(fees.payableNow)} is authorised today. Milestone #2 (${formatInr(fees.remainingMilestoneBase)}) is triggered when work is ready.`
                  : 'Held safely in CRAFTIFIED creator escrow until handoff or digital proof approval.'
              }
            </p>
          </aside>

          <section class="cf-pay-panel" aria-label="Razorpay payment methods">
            ${
              outcome === 'paid'
                ? renderPaidState(fees)
                : outcome === 'failed'
                  ? renderFailedState(fees)
                  : renderMethodSurface(fees)
            }
          </section>
        </div>
      </div>
    `;

    bindEvents();
  }

  function renderMethodSurface(fees              )         {
    const upiValid = /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim());
    const maskedCard =
      formatCardDigits(cardDigits).padEnd(19, '•').slice(0, 19);
    const network = detectCardNetwork(cardDigits);

    return `
      <div class="cf-pay-tabs" role="tablist" aria-label="Payment method">
        ${(['upi', 'card', 'netbanking', 'wallet']                     )
          .map((id) => {
            const labels                                  = {
              upi: 'UPI / QR',
              card: 'Card',
              netbanking: 'Netbanking',
              wallet: 'Wallets',
            };
            return `<button type="button" class="cf-pay-tab" role="tab" data-pay-tab="${id}" aria-selected="${String(activeMethod === id)}">${tabIcon(id)}<span>${labels[id]}</span></button>`;
          })
          .join('')}
      </div>

      <div class="cf-pay-tabpanel" role="tabpanel" data-pay-panel="upi" ${activeMethod !== 'upi' ? 'hidden' : ''}>
        <div class="cf-pay-upi-grid">
          <div class="cf-pay-qr-card">
            <div data-upi-qr>${buildPreviewQrSvg(`${orderRef}:${fees.payableNow}`)}</div>
            <span>SCAN UPI QR</span>
          </div>
          <div style="display:grid;gap:11px;min-width:0;">
            <div>
              <strong style="font-size:14px;">Instant UPI apps</strong>
              <div class="cf-pay-apps" style="margin-top:7px;">
                ${['GPay', 'PhonePe', 'Paytm', 'BHIM']
                  .map(
                    (appName) =>
                      `<button type="button" class="cf-pay-app-pill" data-upi-app="${appName}" aria-pressed="${String(upiApp === appName)}">${appName}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <label class="cf-pay-field">
              <span>Or enter UPI ID / VPA</span>
              <input class="cf-pay-input" type="text" data-upi-input value="${escapeHtml(upiId)}" placeholder="yourname@okaxis" autocomplete="off">
            </label>
            <small data-upi-hint style="font-size:12px;color:${upiValid ? 'var(--accent)' : 'var(--muted)'};">
              ${upiValid ? `Verified format · Request will go to ${escapeHtml(upiId)}` : 'Enter a valid VPA like name@okicici or name@ybl'}
            </small>
          </div>
        </div>
      </div>

      <div class="cf-pay-tabpanel" role="tabpanel" data-pay-panel="card" ${activeMethod !== 'card' ? 'hidden' : ''}>
        <div class="cf-pay-card-visual" aria-hidden="true">
          <div class="cf-pay-card-top">
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="cf-pay-chip-emv"><span></span><span></span><span></span></div>
              <span>Razorpay Card Preview</span>
            </div>
            <strong data-card-network>${escapeHtml(network)}</strong>
          </div>
          <div class="cf-pay-card-num" data-card-preview-num>${escapeHtml(maskedCard)}</div>
          <div class="cf-pay-card-bottom">
            <span data-card-preview-name>${escapeHtml((cardName || 'CARDHOLDER NAME').toUpperCase())}</span>
            <span data-card-preview-exp>${escapeHtml(cardExpiry || 'MM/YY')}</span>
          </div>
        </div>
        <label class="cf-pay-field">
          <span>Card number</span>
          <input class="cf-pay-input" type="text" inputmode="numeric" maxlength="19" data-card-number value="${escapeHtml(formatCardDigits(cardDigits))}" placeholder="4111 1111 1111 1111" autocomplete="off">
        </label>
        <div class="cf-pay-row-2">
          <label class="cf-pay-field">
            <span>Expiry (MM/YY)</span>
            <input class="cf-pay-input" type="text" inputmode="numeric" maxlength="5" data-card-expiry value="${escapeHtml(cardExpiry)}" placeholder="09/28" autocomplete="off">
          </label>
          <label class="cf-pay-field">
            <span>CVV</span>
            <input class="cf-pay-input" type="password" inputmode="numeric" maxlength="4" data-card-cvv value="${escapeHtml(cardCvv)}" placeholder="•••" autocomplete="off">
          </label>
        </div>
        <label class="cf-pay-field">
          <span>Cardholder name</span>
          <input class="cf-pay-input" type="text" data-card-name value="${escapeHtml(cardName)}" placeholder="Name on card" autocomplete="off">
        </label>
      </div>

      <div class="cf-pay-tabpanel" role="tabpanel" data-pay-panel="netbanking" ${activeMethod !== 'netbanking' ? 'hidden' : ''}>
        <div class="cf-pay-bank-grid">
          ${['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Kotak']
            .map(
              (bank) =>
                `<button type="button" class="cf-pay-tile" data-bank-tile="${escapeHtml(bank)}" aria-pressed="${String(selectedBank === bank)}">${escapeHtml(bank)}</button>`
            )
            .join('')}
        </div>
        <label class="cf-pay-field">
          <span>All supported Indian banks</span>
          <select class="cf-pay-select" data-bank-select>
            ${['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Kotak', 'Yes Bank', 'Bank of Baroda', 'Canara Bank', 'IDFC FIRST Bank']
              .map(
                (bank) =>
                  `<option value="${escapeHtml(bank)}" ${selectedBank === bank ? 'selected' : ''}>${escapeHtml(bank)}</option>`
              )
              .join('')}
          </select>
        </label>
      </div>

      <div class="cf-pay-tabpanel" role="tabpanel" data-pay-panel="wallet" ${activeMethod !== 'wallet' ? 'hidden' : ''}>
        <div class="cf-pay-bank-grid">
          ${['PhonePe Wallet', 'Amazon Pay', 'Paytm', 'Mobikwik']
            .map(
              (wallet) =>
                `<button type="button" class="cf-pay-tile" data-wallet-tile="${escapeHtml(wallet)}" aria-pressed="${String(selectedWallet === wallet)}">${escapeHtml(wallet)}</button>`
            )
            .join('')}
        </div>
        <small style="font-size:12px;color:var(--muted);">
          Selected wallet: <strong style="color:var(--ink);">${escapeHtml(selectedWallet)}</strong> · Instant one-tap confirmation once wired to Razorpay.
        </small>
      </div>

      <div class="cf-pay-actions">
        <p data-pay-error role="alert" ${validationError ? '' : 'hidden'} style="margin:0;color:#b42318;font-size:13px;font-weight:600;">${escapeHtml(validationError)}</p>
        <button type="button" class="cf-pay-cta" data-pay-submit ${outcome === 'processing' ? 'disabled' : ''}>
          ${
            outcome === 'processing'
              ? '<span class="cf-pay-spinner" aria-hidden="true"></span><span>Simulating Razorpay confirmation…</span>'
              : `<span data-pay-btn-label>Pay ${formatInr(fees.payableNow)}</span><span aria-hidden="true">→</span>`
          }
        </button>
        <div class="cf-pay-sim-bar">
          <span>Unwired UI · No real charge occurs</span>
          <button type="button" class="cf-pay-sim-link" data-pay-fail-sim>Preview failed retry state</button>
        </div>
      </div>
    `;
  }

  function renderPaidState(fees              )         {
    return `
      <div class="cf-pay-status-card is-paid" role="status">
        <span class="cf-pay-status-badge">✓ Preview payment authorised (Unwired)</span>
        <h3 style="margin:0;font-size:22px;">${formatInr(fees.payableNow)} reserved for ${escapeHtml(initial.creatorName)}</h3>
        <div class="cf-pay-status-meta">
          <div><strong>Reference ID:</strong> ${escapeHtml(lastTxnRef)}</div>
          <div><strong>Method:</strong> ${escapeHtml(activeMethod.toUpperCase())} ${
            activeMethod === 'upi'
              ? `(${escapeHtml(upiApp)})`
              : activeMethod === 'netbanking'
                ? `(${escapeHtml(selectedBank)})`
                : activeMethod === 'wallet'
                  ? `(${escapeHtml(selectedWallet)})`
                  : ''
          }</div>
          <div><strong>Schedule:</strong> ${
            plan === 'deposit'
              ? `50% deposit authorised · ${formatInr(fees.remainingMilestoneBase)} due at delivery milestone`
              : '100% escrow settlement ready'
          }</div>
        </div>
        <div class="cf-pay-trigger-row">
          <button type="button" class="cf-pay-trigger-btn is-primary" data-pay-download>Download preview receipt</button>
          <button type="button" class="cf-pay-trigger-btn" data-pay-reset>Test another payment method</button>
        </div>
      </div>
    `;
  }

  function renderFailedState(fees              )         {
    return `
      <div class="cf-pay-status-card is-failed" role="alert">
        <span class="cf-pay-status-badge">! Payment could not complete (UI Preview)</span>
        <h3 style="margin:0;font-size:20px;">${formatInr(fees.payableNow)} was not deducted</h3>
        <p style="margin:0;font-size:14px;color:var(--muted);">
          Simulated Razorpay gateway decline preview. Let buyers smoothly retry with UPI, Card, or Netbanking without losing their creator booking context.
        </p>
        <div class="cf-pay-trigger-row">
          <button type="button" class="cf-pay-trigger-btn is-primary" data-pay-reset>Retry payment method</button>
        </div>
      </div>
    `;
  }

  function showValidationError(message        , target                     )       {
    validationError = message;
    const errEl = host.querySelector             ('[data-pay-error]');
    if (errEl) {
      errEl.textContent = message;
      errEl.hidden = false;
    }
    if (target) {
      target.focus();
      target.dispatchEvent(new Event('invalid', { bubbles: false }));
    }
  }

  function clearValidationError()       {
    if (!validationError) return;
    validationError = '';
    const errEl = host.querySelector             ('[data-pay-error]');
    if (errEl) {
      errEl.textContent = '';
      errEl.hidden = true;
    }
  }

  function bindEvents()       {
    const closeBtn = host.querySelector                   ('[data-pay-close]');
    if (closeBtn && options.onClose) {
      closeBtn.onclick = () => {
        cancelPendingPayment(host);
        options.onClose?.();
      };
    }

    host.querySelectorAll                  ('input[name="cfPayPlan"]').forEach((input) => {
      input.onchange = () => {
        plan = input.value === 'deposit' ? 'deposit' : 'full';
        render();
      };
    });

    host.querySelectorAll                   ('[data-pay-tab]').forEach((tab) => {
      tab.onclick = () => {
        clearValidationError();
        activeMethod = tab.dataset.payTab                   ;
        render();
      };
    });

    host.querySelectorAll                   ('[data-upi-app]').forEach((btn) => {
      btn.onclick = () => {
        clearValidationError();
        upiApp = btn.dataset.upiApp || 'GPay';
        render();
      };
    });

    const upiInput = host.querySelector                  ('[data-upi-input]');
    if (upiInput) {
      upiInput.oninput = () => {
        upiId = upiInput.value;
        clearValidationError();
        const valid = /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim());
        const hint = host.querySelector             ('[data-upi-hint]');
        if (hint) {
          hint.style.color = valid ? 'var(--accent)' : 'var(--muted)';
          hint.textContent = valid
            ? `Verified format · Request will go to ${upiId.trim()}`
            : 'Enter a valid VPA like name@okicici or name@ybl';
        }
      };
    }

    const numInput = host.querySelector                  ('[data-card-number]');
    if (numInput) {
      numInput.oninput = () => {
        cardDigits = numInput.value.replace(/\D/g, '').slice(0, 16);
        clearValidationError();
        const formatted = formatCardDigits(cardDigits);
        numInput.value = formatted;
        const preview = host.querySelector('[data-card-preview-num]');
        if (preview) preview.textContent = formatted.padEnd(19, '•').slice(0, 19);
        const networkEl = host.querySelector('[data-card-network]');
        if (networkEl) networkEl.textContent = detectCardNetwork(cardDigits);
      };
    }

    const expInput = host.querySelector                  ('[data-card-expiry]');
    if (expInput) {
      expInput.oninput = () => {
        clearValidationError();
        const clean = expInput.value.replace(/\D/g, '').slice(0, 4);
        cardExpiry = clean.length > 2 ? clean.slice(0, 2) + '/' + clean.slice(2) : clean;
        expInput.value = cardExpiry;
        const preview = host.querySelector('[data-card-preview-exp]');
        if (preview) preview.textContent = cardExpiry || 'MM/YY';
      };
    }

    const cvvInput = host.querySelector                  ('[data-card-cvv]');
    if (cvvInput) {
      cvvInput.oninput = () => {
        clearValidationError();
        cardCvv = cvvInput.value.replace(/\D/g, '').slice(0, 4);
        cvvInput.value = cardCvv;
      };
    }

    const nameInput = host.querySelector                  ('[data-card-name]');
    if (nameInput) {
      nameInput.oninput = () => {
        clearValidationError();
        cardName = nameInput.value;
        const preview = host.querySelector('[data-card-preview-name]');
        if (preview) preview.textContent = (cardName || 'CARDHOLDER NAME').toUpperCase();
      };
    }

    host.querySelectorAll                   ('[data-bank-tile]').forEach((btn) => {
      btn.onclick = () => {
        selectedBank = btn.dataset.bankTile || 'HDFC Bank';
        render();
      };
    });

    const bankSelect = host.querySelector                   ('[data-bank-select]');
    if (bankSelect) {
      bankSelect.onchange = () => {
        selectedBank = bankSelect.value;
        render();
      };
    }

    host.querySelectorAll                   ('[data-wallet-tile]').forEach((btn) => {
      btn.onclick = () => {
        selectedWallet = btn.dataset.walletTile || 'PhonePe Wallet';
        render();
      };
    });

    const submitBtn = host.querySelector                   ('[data-pay-submit]');
    if (submitBtn) {
      submitBtn.onclick = () => {
        if (activeMethod === 'upi' && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim())) {
          showValidationError('Enter a valid UPI ID (e.g. name@okicici) to preview checkout.', upiInput);
          return;
        }
        if (activeMethod === 'card') {
          if (cardDigits.length < 12) {
            showValidationError('Enter at least 12 card digits for card checkout preview.', numInput);
            return;
          }
          if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
            showValidationError('Enter expiry in MM/YY format.', expInput);
            return;
          }
          if (cardCvv.length < 3) {
            showValidationError('Enter a 3 or 4 digit CVV.', cvvInput);
            return;
          }
        }
        clearValidationError();
        cancelPendingPayment(host);
        outcome = 'processing';
        render();
        const timerId = window.setTimeout(() => {
          pendingPaymentTimers.delete(host);
          if (!host.isConnected || (host instanceof HTMLDialogElement && !host.open)) return;
          lastTxnRef = 'pay_preview_' + Math.random().toString(36).slice(2, 10);
          outcome = 'paid';
          render();
        }, 700);
        pendingPaymentTimers.set(host, timerId);
      };
    }

    const failBtn = host.querySelector                   ('[data-pay-fail-sim]');
    if (failBtn) {
      failBtn.onclick = () => {
        cancelPendingPayment(host);
        outcome = 'failed';
        render();
      };
    }

    const resetBtn = host.querySelector                   ('[data-pay-reset]');
    if (resetBtn) {
      resetBtn.onclick = () => {
        cancelPendingPayment(host);
        outcome = 'idle';
        render();
      };
    }

    const downloadBtn = host.querySelector                   ('[data-pay-download]');
    if (downloadBtn) {
      downloadBtn.onclick = () => {
        const fees = calculateFees(currentPayload.amount, plan);
        const receipt = {
          mode: 'UNWIRED_UI_PREVIEW',
          orderRef,
          previewPaymentId: lastTxnRef,
          creator: {
            id: initial.creatorId,
            name: initial.creatorName,
            role: initial.creatorRole || 'Creator',
          },
          plan,
          method: activeMethod,
          breakdown: fees,
          createdAt: new Date().toISOString(),
        };
        const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `craftified-receipt-${orderRef}.json`;
        link.click();
        URL.revokeObjectURL(url);
      };
    }
  }

  render();

  return {
    updateAmount(nextAmount        )       {
      currentPayload.amount = nextAmount;
      if (outcome !== 'idle') return;
      const fees = calculateFees(currentPayload.amount, plan);
      const fullFees = calculateFees(currentPayload.amount, 'full');
      const depositFees = calculateFees(currentPayload.amount, 'deposit');
      const setText = (sel        , text        ) => {
        const node = host.querySelector(sel);
        if (node) node.textContent = text;
      };
      setText('[data-plan-amt="full"]', formatInr(fullFees.payableNow));
      setText('[data-plan-amt="deposit"]', formatInr(depositFees.payableNow));
      setText('[data-plan-rem="deposit"]', formatInr(depositFees.remainingMilestoneBase));
      setText('[data-fee="base"]', formatInr(fees.baseTotal));
      setText('[data-fee="advance"]', formatInr(fees.dueNowBase));
      setText('[data-fee="balance"]', formatInr(fees.remainingMilestoneBase));
      setText('[data-fee="platform"]', formatInr(fees.platformFee));
      setText('[data-fee="gst"]', formatInr(fees.gstOnFee));
      setText('[data-fee="total"]', formatInr(fees.payableNow));
      setText(
        '[data-milestone-hint]',
        plan === 'deposit'
          ? `Only ${formatInr(fees.payableNow)} is authorised today. Milestone #2 (${formatInr(fees.remainingMilestoneBase)}) is triggered when work is ready.`
          : 'Held safely in CRAFTIFIED creator escrow until handoff or digital proof approval.'
      );
      setText('[data-pay-btn-label]', `Pay ${formatInr(fees.payableNow)}`);
      const qrHost = host.querySelector('[data-upi-qr]');
      if (qrHost) qrHost.innerHTML = buildPreviewQrSvg(`${orderRef}:${fees.payableNow}`);
    },
    destroy()       {
      cancelPendingPayment(host);
    },
  };
}

export function openCreatorPaymentModal(payload                       )       {
  if (!document.querySelector('link[href$="creator-payment.css"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/assets/css/creator-payment.css';
    document.head.append(link);
  }
  let dialog = document.getElementById(DIALOG_ID)                            ;
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = DIALOG_ID;
    dialog.className = 'cf-pay-dialog';
    dialog.setAttribute('aria-label', 'Creator Razorpay checkout preview');
    dialog.addEventListener('close', () => cancelPendingPayment(dialog ));
    dialog.addEventListener('click', (event            ) => {
      if (event.target === dialog) dialog?.close();
    });
    document.body.append(dialog);
  }

  renderCreatorCheckout(dialog, payload, {
    showClose: true,
    onClose: () => dialog?.close(),
  });

  if (!dialog.open) {
    dialog.showModal();
  }
}

export function collectAllCreators()                          {
  const g = getWindowAny();
  const data = g.campusCircleData || {};
  const list                          = [
    ...(data.featuredProfiles || []),
    ...(data.extraProfiles || []),
  ];
  const seenIds = new Set(list.map((c) => c.id));
  const seenEmails = new Set(list.map((c) => c.email?.toLowerCase()).filter(Boolean));

  for (const prof of g.KKState?.kk_user_profiles || []) {
    const id = String(prof.id || prof.email || '');
    const email = prof.email?.toLowerCase();
    if (!id || seenIds.has(id) || (email && seenEmails.has(email))) continue;
    seenIds.add(id);
    if (email) seenEmails.add(email);
    list.push({
      id,
      name: prof.name || 'Creator',
      title: prof.title || 'Studio Creator',
      email: prof.email,
      owner: prof.owner,
      image: normalizeAssetUrl(prof.image),
      priceRange: prof.priceRange,
    });
  }

  for (const user of g.KKState?.kk_users || []) {
    if (!(user.roles || []).includes('seller') || user.reviewStatus !== 'approved') continue;
    const id = String(user._id || user.id || user.email || '');
    const email = user.email?.toLowerCase();
    if (!id || seenIds.has(id) || (email && seenEmails.has(email))) continue;
    seenIds.add(id);
    if (email) seenEmails.add(email);
    const firstWork = user.portfolioImages?.[0];
    const thumb = typeof firstWork === 'string' ? firstWork : (firstWork?.data || firstWork?.url || '');
    list.push({
      id,
      name: user.fullName || user.name || 'Creator',
      title: user.title || user.bio?.slice(0, 60) || 'Independent Creator',
      email: user.email,
      image: normalizeAssetUrl(thumb),
    });
  }
  return list;
}

export function mountCreatorCheckoutPage()       {
  const host = document.getElementById('creatorCheckoutMount');
  const select = document.getElementById('checkoutCreatorSelect')                            ;
  const amountInput = document.getElementById('checkoutAmountInput')                           ;
  const chipsRow = document.getElementById('checkoutCreatorChips');
  if (!host) return;

  const creators = collectAllCreators();
  const params = new URLSearchParams(location.search);
  const requestedMakerId = params.get('maker') || '';
  const initialPlan              = params.get('plan') === 'deposit' ? 'deposit' : 'full';
  const brief = params.get('brief') || '';
  const preferredDate = params.get('due') || '';
  const bookingId = params.get('booking') || '';
  let controller                                   = null;

  let selected =
    creators.find(
      (c) =>
        c.id === requestedMakerId ||
        c.name.toLowerCase() === requestedMakerId.toLowerCase() ||
        c.email === requestedMakerId
    ) ||
    creators[0] || {
      id: 'creator-preview',
      name: params.get('name') || 'Studio Creator',
      title: 'Handmade & Custom Art',
      image: '/assets/images/craftified-icon.png',
      priceRange: { defaultValue: 950 },
    };

  let currentAmount = parseBudgetRupees(
    params.get('amount'),
    selected.priceRange?.defaultValue || 950
  );

  if (select) {
    select.innerHTML = creators
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}" ${c.id === selected.id ? 'selected' : ''}>${escapeHtml(c.name)}${c.title ? ' · ' + escapeHtml(c.title) : ''}</option>`
      )
      .join('');
  }

  if (amountInput) {
    amountInput.value = String(currentAmount);
  }

  function renderChips()       {
    if (!chipsRow) return;
    chipsRow.innerHTML = creators
      .slice(0, 8)
      .map(
        (c) => `
          <button type="button" class="cf-pay-chip" data-chip-creator="${escapeHtml(c.id)}" aria-pressed="${String(c.id === selected.id)}">
            <img src="${escapeHtml(normalizeAssetUrl(c.image))}" alt="">
            <span>${escapeHtml(c.name)}</span>
          </button>`
      )
      .join('');

    chipsRow.querySelectorAll                   ('[data-chip-creator]').forEach((btn) => {
      btn.onclick = () => {
        const next = creators.find((c) => c.id === btn.dataset.chipCreator);
        if (!next) return;
        selected = next;
        if (select) select.value = selected.id;
        if (!params.get('amount') && selected.priceRange?.defaultValue) {
          currentAmount = selected.priceRange.defaultValue;
          if (amountInput) amountInput.value = String(currentAmount);
        }
        renderChips();
        draw();
      };
    });
  }

  function draw()       {
    if (!host) return;
    controller?.destroy();
    controller = renderCreatorCheckout(host, {
      creatorId: selected.id,
      creatorName: selected.name,
      creatorRole: selected.title || 'CRAFTIFIED Creator',
      creatorEmail: selected.email || selected.owner,
      creatorAvatar: selected.image,
      amount: currentAmount,
      plan: initialPlan,
      bookingId,
      brief,
      preferredDate,
      requestKind: bookingId ? 'Accepted booking payment' : 'Creator studio checkout',
    });
  }

  if (select) {
    select.onchange = () => {
      const next = creators.find((c) => c.id === select.value);
      if (!next) return;
      selected = next;
      if (selected.priceRange?.defaultValue) {
        currentAmount = selected.priceRange.defaultValue;
        if (amountInput) amountInput.value = String(currentAmount);
      }
      renderChips();
      draw();
    };
  }

  if (amountInput) {
    amountInput.oninput = () => {
      const val = Number(amountInput.value);
      if (Number.isFinite(val) && val >= 100 && val <= 250000) {
        currentAmount = Math.round(val);
        controller?.updateAmount(currentAmount);
      }
    };
  }

  renderChips();
  draw();
}

const g = getWindowAny();
g.CFPayment = {
  calculateFees,
  renderCreatorCheckout,
  openCreatorPaymentModal,
  mountCreatorCheckoutPage,
};
