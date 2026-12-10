export interface HelpTopic {
  id: string;
  audience: 'customer' | 'provider' | 'creator' | 'both';
  title: string;
  steps: string[];
  link?: string; // path on the iStylist server with the full write-up
}

export const HELP_TOPICS: HelpTopic[] = [
  { id: 'book', audience: 'customer', title: 'How do I book a service?', steps: [
    'Search or browse and open a provider.',
    'Choose a service, then a date and a free time slot. If the provider has staff, you can pick who and their gender.',
    'For a home visit, share your location and address. The travel fee is shown before you pay.',
    'Tap Confirm Booking. Your payment is taken from your wallet and held safely.',
  ] },
  { id: 'wallet', audience: 'customer', title: 'How does my wallet and payment work?', steps: [
    'Top up your wallet from the Wallet tab.',
    'When you book, the amount moves into escrow. That means we hold it, not the provider.',
    'When the session is marked completed, the money is released to the provider.',
    'If the provider cancels or declines, your money comes back to you.',
  ] },
  { id: 'reschedule', audience: 'customer', title: 'Can I change or cancel a booking?', steps: [
    'Open the booking in Bookings. Reschedule is free up to 30 minutes before the appointment, up to 2 changes.',
    'The other side has to accept a new time. Your payment stays safely held meanwhile.',
    'To cancel, use Cancel on the booking. The cancellation rules are shown before you confirm.',
  ] },
  { id: 'group', audience: 'customer', title: 'How do I book for a group?', steps: [
    'Open Profile, then Group bookings, then Book for a group.',
    'Choose the kind of group (family, friends, colleagues and so on) and give it a name.',
    'Add each person, then pick a service for them. Link a person\'s iStylist account if they have one.',
    'Create the group, then pay for everyone at once from your wallet. Each provider gets their own booking.',
    'A person with a linked account gets an invitation to accept and sees their own sessions.',
  ] },
  { id: 'shop-order', audience: 'customer', title: 'How do shop orders and refunds work?', steps: [
    'Orders show their status: placed, accepted, shipped, delivered.',
    'If something is wrong, open the order and tap Request a refund. Tell the seller why.',
    'You can ask once per order, and only within the seller\'s return window after delivery.',
    'Refunds are handled by the seller by hand. They will mark the order Refunded after paying you back, or decline with a reason.',
  ] },
  { id: 'setup', audience: 'provider', title: 'How do I get my profile ready?', steps: [
    'Add a profile photo, a short bio, your services and your working hours.',
    'Set your area and location so customers nearby can find you.',
    'Open My Growth to see exactly what is left to do.',
    'Verify your identity to earn the verified tick. Certified providers also show their certification.',
  ] },
  { id: 'requests', audience: 'provider', title: 'How do I handle booking requests?', steps: [
    'New requests appear in Bookings under Pending. Confirm or decline them quickly.',
    'On the day, check the customer in and start the session.',
    'You can mark a session completed 15 minutes after it starts. This releases your payment.',
    'Use Mark No-Show if the customer does not turn up.',
  ] },
  { id: 'payouts', audience: 'provider', title: 'How do I get paid?', steps: [
    'Your earnings arrive in your wallet after a session is completed, minus the 7% iStylist commission.',
    'Open Withdraw, enter the amount and your account password to confirm.',
    'There is a ₦100 withdrawal fee. Withdrawals are paid out by hand, so they are not instant.',
  ] },
  { id: 'staff', audience: 'provider', title: 'How do I add staff?', steps: [
    'Business accounts can open Manage Staff and tap the plus button.',
    'Enter the name, role and gender, and add a photo and a short bio.',
    'Choose which services each staff member offers. Customers can then book a specific person.',
  ] },
  { id: 'shop', audience: 'provider', title: 'How does my shop work?', steps: [
    'Add your own products from the Shop tab. Only iStylist Official products can be added to your shop from the marketplace.',
    'Use the Marketplace tab to buy stock from other providers with Buy for My Shop.',
    'Set your return and delivery policy so buyers know what to expect.',
    'Update each order as it moves: accepted, shipped, delivered. Delivery is handled by you.',
  ] },
  { id: 'shop-refund', audience: 'provider', title: 'What do I do when a buyer asks for a refund?', steps: [
    'A banner appears on the order with the buyer\'s reason.',
    'If you agree, pay the buyer back yourself, then tap Refunded. Refunds are manual.',
    'If you do not agree, tap Decline refund and give a short reason. The buyer is told and can contact support.',
  ] },
  { id: 'creator-start', audience: 'creator', title: 'How do I set up as a Content Creator?', steps: [
    'Open My media kit from your dashboard and add your niche, Instagram, TikTok and YouTube links, follower counts and portfolio links.',
    'Go to Services and add the packages you sell from the Content Creators category: videos, product photography, event coverage, brand promotion, video editing or monthly social content. You set your own prices.',
    'Add photos of your best work under Portfolio so clients can judge your style.',
    'Complete identity verification (KYC) from the dashboard to get the Verified badge and withdraw your earnings.',
  ] },
  { id: 'creator-project', audience: 'creator', title: 'How does a content project work?', steps: [
    'A client books one of your packages and writes a brief: what they need, a reference link and the date they need it by.',
    'Accept the booking, then create the work.',
    'Paste links to the finished files (Google Drive, Dropbox, WeTransfer) in the project panel on the booking and submit for review.',
    'The client approves, or asks for changes. Two revisions are included.',
    'When the client approves, the payment held for the project is released to your wallet.',
  ] },
  { id: 'creator-shop', audience: 'creator', title: 'Can I sell products as a creator?', steps: [
    'Yes. Open Shop to list products such as presets, props or merchandise.',
    'Orders, refunds and payouts work the same as for any other provider. The shop commission applies to each sale.',
  ] },
  { id: 'events', audience: 'customer', title: 'How do I find and buy event tickets?', steps: [
    'Open Events from the home page to see upcoming beauty and lifestyle events.',
    'Tap an event to see the date, venue and ticket types, then choose how many tickets you want.',
    'Pay with your card or wallet. Your ticket appears under My Tickets.',
    'Show the ticket QR code at the entrance. Report an event from its page if something looks wrong.',
  ] },
  { id: 'provider-events', audience: 'provider', title: 'How do I use Events?', steps: [
    'Open Events to see what is coming up and where you can get seen.',
    'Keep your profile and photos fresh so people attending events can find and book you.',
  ] },
  { id: 'tour', audience: 'both', title: 'What does the app tour show me?', steps: [
    'The welcome tour covers your profile, booking, getting paid, group bookings, the shop and events.',
    'It shows once when you first sign in. Everything it mentions is explained in these Help topics too.',
    'Need a refresher? Come back to this page any time.',
  ] },
  { id: 'safety', audience: 'both', title: 'How do I stay safe?', steps: [
    'Keep chats and payments inside iStylist so you are protected.',
    'Do not share phone numbers or bank details in chat.',
    'Use Report on a profile, event or message if something feels wrong, and set an emergency contact in Safety settings.',
  ] },
  { id: 'delete-account', audience: 'both', title: 'How do I delete my account?', link: '/delete-account', steps: [
    'Open Settings and tap Delete Account. Enter your password to confirm.',
    'First finish or cancel any open bookings, deliver or cancel shop orders, hold or cancel events with sold tickets, and withdraw your wallet balance. The delete screen lists anything still open and the button stays off until it is clear.',
    'When you delete, your services, shop items, events and posts are removed and you no longer appear in search or anywhere on iStylist. Payment and dispute records we must keep stay on file.',
    'Cannot sign in? Email support@istylist.online from your account email with the subject: Delete my account.',
  ] },
];
