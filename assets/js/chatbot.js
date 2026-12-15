/**
 * assets/js/chatbot.js
 * CRAFTIFIED — Campus Support & Policy Assistant Chatbot
 * Provides instant answers regarding safe meetups, seller verification,
 * mentor booking, ad boosts, points, emergency support, and marketplace rules.
 */
(function() {
  'use strict';

  // Knowledge base for CRAFTIFIED assistant
  const FAQ_DATA = [
    {
      keywords: ['verify', 'verified', 'badge', 'portfolio', 'seller', 'review'],
      question: 'How do I become a verified seller?',
      answer: 'Register with your email, add a short bio and a portfolio image, and submit a college or government-issued ID for private review. You can publish listings after a moderator approves your seller account.'
    },
    {
      keywords: ['safe', 'meetup', 'safety', 'zone', 'place', 'where to meet', 'exchange'],
      question: 'Where are the safe meetup zones?',
      answer: 'Meet during opening hours in a staffed public area. Avoid private residences and isolated meeting spots.'
    },
    {
      keywords: ['phone', 'number', 'whatsapp', 'insta', 'personal', 'limit', 'rules', 'contact'],
      question: 'Can I share my phone number or WhatsApp in chat?',
      answer: 'No. To prevent harassment and scams, CRAFTIFIED strictly blocks phone numbers, social media handles, and personal addresses in chat. Conversations are capped at 25 messages/day per buyer-seller pair to ensure respectful communication.'
    },
    {
      keywords: ['mentor', 'booking', 'seniors', 'syllabus', 'tutor', 'teach'],
      question: 'How does mentor booking work?',
      answer: 'Browse our Mentor Directory filtered by subject and year. Mentors teach aligned with your university syllabus. You can view their hourly rates or free sessions, check ratings, and request a session directly.'
    },
    {
      keywords: ['boost', 'money', 'ad', 'feature', 'featured', 'promote'],
      question: 'How do I boost an ad listing?',
      answer: 'Go to your listing or My profile and select "Boost Listing". You can promote your item for 24h (₹99), 3 days (₹199), or 7 days (₹299) to place it at the top of the marketplace with a "Featured" badge, or redeem 500 CRAFTIFIED points.'
    },
    {
      keywords: ['point', 'points', 'reward', 'earn', 'redeem'],
      question: 'How does the points system work?',
      answer: 'You earn points through marketplace activity: 50 welcome points when you register, 20 pts for 4+ star reviews, 10 pts for creating a listing, and 100 pts for getting a verified portfolio. Redeem 500 pts for a free 24-hour ad boost!'
    },
    {
      keywords: ['emergency', 'security', 'police', 'doctor', 'clinic', 'proctor', 'help'],
      question: 'What do I do in an emergency?',
      answer: 'In an immediate emergency in India, call 112. You can also visit our Emergency page in the top menu or submit a private incident report.'
    },
    {
      keywords: ['return', 'refund', 'payment', 'cash', 'upi'],
      question: 'How do payments work?',
      answer: 'Inspect all items physically in a public meeting place before concluding payment. Pay the seller directly in person once satisfied with the item condition.'
    }
  ];

  function createChatbotUI() {
    if (document.getElementById('kkChatbotWidget')) return;

    // Chatbot launcher and container styles
    const style = document.createElement('style');
    style.textContent = `
      .kk-chatbot-launcher {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 9998;
        display: flex;
        align-items: center;
        gap: 8px;
        background: var(--accent);
        color: #fff;
        border: none;
        border-radius: 8px;
        padding: 12px 18px;
        font-family: inherit;
        font-size: 0.9rem;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 4px 16px rgba(0,0,0,0.25);
        transition: transform 0.15s ease, opacity 0.2s;
      }
      .kk-chatbot-launcher:hover {
        transform: translateY(-2px);
      }
      .kk-chatbot-launcher:active {
        transform: scale(0.98);
      }
      .kk-chatbot-modal {
        position: fixed;
        bottom: 84px;
        right: 24px;
        width: 360px;
        max-width: calc(100vw - 32px);
        height: 500px;
        max-height: calc(100vh - 120px);
        background: var(--surface);
        border: 1.5px solid var(--border);
        border-radius: 12px;
        box-shadow: 0 12px 36px rgba(0,0,0,0.3);
        z-index: 9999;
        display: none;
        flex-direction: column;
        overflow: hidden;
      }
      .kk-chatbot-modal.open {
        display: flex;
      }
      .kk-chat-header {
        padding: 14px 16px;
        background: var(--card-bg);
        border-bottom: 1px solid var(--border);
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .kk-chat-header-title {
        font-size: 0.95rem;
        font-weight: 800;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .kk-chat-close {
        background: none;
        border: none;
        color: var(--text-secondary);
        font-size: 1.2rem;
        cursor: pointer;
        padding: 4px;
        line-height: 1;
      }
      .kk-chat-body {
        flex: 1;
        padding: 14px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
        background: var(--bg);
      }
      .kk-msg {
        max-width: 85%;
        padding: 10px 14px;
        border-radius: 8px;
        font-size: 0.85rem;
        line-height: 1.45;
      }
      .kk-msg.bot {
        background: var(--surface);
        border: 1px solid var(--border);
        color: var(--text-primary);
        align-self: flex-start;
      }
      .kk-msg.user {
        background: var(--accent);
        color: #fff;
        align-self: flex-end;
      }
      .kk-faq-pills {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 6px;
      }
      .kk-faq-btn {
        text-align: left;
        background: var(--card-bg);
        border: 1px solid var(--border);
        color: var(--text-primary);
        padding: 8px 12px;
        border-radius: 6px;
        font-family: inherit;
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
        transition: border-color 0.2s, background 0.2s;
      }
      .kk-faq-btn:hover {
        border-color: var(--accent);
        background: var(--tag-bg);
      }
      .kk-chat-footer {
        padding: 10px 12px;
        background: var(--surface);
        border-top: 1px solid var(--border);
        display: flex;
        gap: 8px;
      }
      .kk-chat-input {
        flex: 1;
        padding: 9px 12px;
        border-radius: 6px;
        border: 1px solid var(--border);
        background: var(--card-bg);
        color: var(--text-primary);
        font-family: inherit;
        font-size: 0.85rem;
        outline: none;
      }
      .kk-chat-input:focus {
        border-color: var(--accent);
      }
      .kk-chat-send {
        background: var(--accent);
        color: #fff;
        border: none;
        border-radius: 6px;
        padding: 0 14px;
        font-weight: 700;
        cursor: pointer;
      }
    `;
    document.head.appendChild(style);

    // Launcher button
    const launcher = document.createElement('button');
    launcher.id = 'kkChatbotWidget';
    launcher.className = 'kk-chatbot-launcher';
    launcher.setAttribute('aria-label', 'Open CRAFTIFIED assistant');
    launcher.innerHTML = '<span>Marketplace Guide</span>';
    const guideSlot=document.querySelector('.market-end .market-signature');
    (guideSlot || document.body).appendChild(launcher);

    // Chat modal
    const modal = document.createElement('div');
    modal.className = 'kk-chatbot-modal';
    modal.id = 'kkChatbotModal';
    modal.innerHTML = `
      <div class="kk-chat-header">
        <div class="kk-chat-header-title">
          <span>CRAFTIFIED Marketplace Guide</span>
        </div>
        <button class="kk-chat-close" id="kkChatClose" aria-label="Close assistant">✕</button>
      </div>
      <div class="kk-chat-body" id="kkChatBody">
        <div class="kk-msg bot">
          Hello! I am the CRAFTIFIED Marketplace Guide. How can I help you today?
          <div class="kk-faq-pills">
            <button class="kk-faq-btn" data-faq="0">How do I become a verified seller?</button>
            <button class="kk-faq-btn" data-faq="1">Where are the safe meetup zones?</button>
            <button class="kk-faq-btn" data-faq="2">What are the chat & privacy rules?</button>
            <button class="kk-faq-btn" data-faq="4">How do I boost an ad listing?</button>
            <button class="kk-faq-btn" data-faq="5">How do creator points work?</button>
          </div>
        </div>
      </div>
      <form class="kk-chat-footer" id="kkChatForm">
        <input type="text" class="kk-chat-input" id="kkChatInput" placeholder="Ask about safety, points, mentors..." autocomplete="off">
        <button type="submit" class="kk-chat-send">Send</button>
      </form>
    `;
    document.body.appendChild(modal);

    // Event listeners
    const chatBody = document.getElementById('kkChatBody');
    const chatInput = document.getElementById('kkChatInput');
    const chatForm = document.getElementById('kkChatForm');
    const chatClose = document.getElementById('kkChatClose');

    launcher.addEventListener('click', () => {
      modal.classList.toggle('open');
      if (modal.classList.contains('open')) {
        chatInput.focus();
        modal.dispatchEvent(new Event('cf:panel-open', {bubbles:true}));
      }
    });

    chatClose.addEventListener('click', () => {
      modal.classList.remove('open');
    });

    // Handle FAQ button clicks
    chatBody.addEventListener('click', (e) => {
      const btn = e.target.closest('.kk-faq-btn');
      if (btn) {
        const idx = parseInt(btn.dataset.faq, 10);
        const item = FAQ_DATA[idx];
        if (item) {
          appendUserMsg(item.question);
          setTimeout(() => appendBotMsg(item.answer), 300);
        }
      }
    });

    function appendUserMsg(text) {
      const div = document.createElement('div');
      div.className = 'kk-msg user';
      div.textContent = text;
      chatBody.appendChild(div);
      chatBody.scrollTop = chatBody.scrollHeight;
    }

    function appendBotMsg(text) {
      const div = document.createElement('div');
      div.className = 'kk-msg bot';
      div.textContent = text;
      chatBody.appendChild(div);
      chatBody.scrollTop = chatBody.scrollHeight;
    }

    // Handle typed query
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = chatInput.value.trim();
      if (!query) return;

      appendUserMsg(query);
      chatInput.value = '';

      setTimeout(() => {
        const qLower = query.toLowerCase();
        let bestMatch = null;
        let bestScore = 0;

        for (const item of FAQ_DATA) {
          let score = 0;
          for (const kw of item.keywords) {
            if (qLower.includes(kw)) score += 1;
          }
          if (score > bestScore) {
            bestScore = score;
            bestMatch = item;
          }
        }

        if (bestMatch && bestScore > 0) {
          appendBotMsg(bestMatch.answer);
        } else {
          appendBotMsg("I specialize in CRAFTIFIED marketplace policies, verified seller applications, mentor bookings, safe meetup zones, and ad boosts. Try asking one of the recommended topics above or check our Emergency and Safety pages.");
        }
      }, 350);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createChatbotUI);
  } else {
    createChatbotUI();
  }
})();

