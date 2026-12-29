// Owner 2026-12-15: the one-line "what to expect" shown ABOVE the Pickup box on the customer's first booking step while bidding is on (bidding = every new booking).
export const BID_FLOW_NOTE = {
  en: "Post your load, drivers will quote their fare, then book a vehicle from the list.",
  hi: "लोड पोस्ट करें, ड्राइवर भाड़ा कोट करेंगे, लिस्ट देखकर गाड़ी बुक करें।", // the owner's own wording (2026-12-15)
  mr: "लोड पोस्ट करा, ड्रायव्हर भाडे कोट करतील, यादी पाहून गाडी बुक करा.",
};
export const bidFlowNote = (lang) => BID_FLOW_NOTE[lang] || BID_FLOW_NOTE.hi;
