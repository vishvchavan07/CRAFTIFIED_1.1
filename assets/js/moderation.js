/**
 * assets/js/moderation.js
 * CRAFTIFIED — Client-side chat moderation engine
 * Filters out phone numbers, emails, addresses, external handles, and enforces chat limits
 * to keep transactions, communication, and meetups safe and on-platform.
 */
(function() {
  'use strict';

  const DAILY_MSG_LIMIT = 25; // Maximum messages per conversation per 24 hours

  const MODERATION_RULES = [
    {
      id: 'phone_number',
      // Matches standard numbers, formatted with country code, or spaced digits
      regex: /(\+?\d{1,3}[\s-]?)?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}|\b\d{5}[\s-]?\d{5}\b/gi,
      reason: 'Sharing phone numbers is strictly prohibited. Keep all communication on CRAFTIFIED for safety and verified deal records.'
    },
    {
      id: 'phone_disguised',
      // Matches text numbers like "call me nine eight" or "wa me"
      regex: /\b(call|contact|ping|whatsapp|text|ring)\s+(me\s+)?(at|on)?\s*([0-9\s-]{7,}|nine|eight|seven|six|five|four|three|two|one|zero)/gi,
      reason: 'Attempting to share offline contact numbers is blocked. Use on-platform chat only.'
    },
    {
      id: 'email_address',
      regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi,
      reason: 'Sharing private email addresses is not permitted. Please chat within CRAFTIFIED.'
    },
    {
      id: 'external_app',
      // External messaging and social networks
      regex: /\b(insta|instagram|ig|whatsapp|wa|snap|snapchat|telegram|tg|discord|fb|facebook|twitter|x\.com)\b/gi,
      reason: 'Redirecting conversations to external apps is against CRAFTIFIED safety rules. Transactions outside the platform are not protected.'
    },
    {
      id: 'private_address',
      // Disallow sharing private hostel rooms or off-campus residences
      regex: /\b(room\s*(no|number)?\s*\d+|flat\s*(no|number)?\s*\d+|hostel\s*(block|room|wing)\s*[a-z0-9]+|come\s*to\s*my\s*(room|flat|place|pg|hostel))\b/gi,
      reason: 'Do not share private residential or hostel room addresses. Meet exclusively at official campus safe exchange zones (Library, SAC, Cafeteria).'
    },
    {
      id: 'financial_details',
      // Banking details, UPI handles, cards
      regex: /\b([a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}|ifsc|account\s*(no|number)|cvv|debit\s*card|credit\s*card)\b/gi,
      reason: 'Do not transmit bank credentials, account numbers, or external payment handles in chat.'
    }
  ];

  const moderation = {
    DAILY_MSG_LIMIT: DAILY_MSG_LIMIT,

    /**
     * Checks a message string against moderation rules.
     * @param {string} text - The message to check.
     * @returns {object} { ok: boolean, reason: string | null, ruleId: string | null }
     */
    checkMessage: function(text) {
      if (!text) return { ok: true, reason: null, ruleId: null };

      for (let rule of MODERATION_RULES) {
        // Reset regex state in case of global flag
        rule.regex.lastIndex = 0;
        if (rule.regex.test(text)) {
          return { ok: false, reason: rule.reason, ruleId: rule.id };
        }
      }
      return { ok: true, reason: null, ruleId: null };
    },

    /**
     * Enforces conversation rate limits (Item 11: limit to talk with customer)
     * @param {string} threadId - Conversation ID
     * @param {string} senderEmail - Sender's email
     * @returns {object} { allowed: boolean, remaining: number, reason: string | null }
     */
    checkDailyLimit: function(threadId, senderEmail) {
      const chats = JSON.parse(localStorage.getItem('kk_chats') || '[]');
      const thread = chats.find(c => c.id === threadId);
      if (!thread || !thread.messages) return { allowed: true, remaining: DAILY_MSG_LIMIT, reason: null };

      const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
      const recentCount = thread.messages.filter(m => m.sender === senderEmail && new Date(m.ts).getTime() > oneDayAgo).length;

      if (recentCount >= DAILY_MSG_LIMIT) {
        return {
          allowed: false,
          remaining: 0,
          reason: `Daily conversation limit reached (${DAILY_MSG_LIMIT} messages/day). This protects campus users from harassment and spam. You can message again tomorrow.`
        };
      }

      return { allowed: true, remaining: DAILY_MSG_LIMIT - recentCount, reason: null };
    },

    /**
     * Logs a moderation strike against the user profile in localStorage.
     * @param {string} email - User email
     * @param {string} text - The blocked message
     * @param {string} ruleId - The rule triggered
     */
    logStrike: function(email, text, ruleId) {
      const users = JSON.parse(localStorage.getItem('kk_users') || '[]');
      const user = users.find(u => u.email === email);

      if (user) {
        user.moderationStrikes = (user.moderationStrikes || 0) + 1;
        user.strikeLog = user.strikeLog || [];
        user.strikeLog.push({
          ruleId: ruleId,
          text: text.substring(0, 100),
          date: new Date().toISOString()
        });
        localStorage.setItem('kk_users', JSON.stringify(users));
      }
    }
  };

  if (typeof module !== 'undefined') module.exports = moderation;
  else window.KKModeration = moderation;
})();
