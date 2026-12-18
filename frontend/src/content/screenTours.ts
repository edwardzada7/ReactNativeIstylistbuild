// Short guide for each screen. Key = the screen's route segments joined with "/".
// "tab" points at a bottom tab (0 Home, 1 Bookings, 2 Feeds, 3 Shop, 4 Wallet) so the real button is highlighted.
export type ScreenStep = { scene: string; title: string; text: string; say?: string; tab?: number; tabLabel?: string; key?: string; keyLabel?: string };
export type ScreenGuide = { name: string; steps: ScreenStep[] };

const g = (name: string, steps: ScreenStep[]): ScreenGuide => ({ name, steps });

export const SCREEN_GUIDES: Record<string, ScreenGuide> = {
  // ---------- customer tabs ----------
  '(tabs)/bookings': g('My bookings', [
    { scene: 'calendar', title: 'Your bookings', text: 'Upcoming and past bookings are listed here. Tap one to see the details, reschedule or cancel.' },
    { scene: 'booking', title: 'Booked, then what?', text: 'After you pay, the provider accepts. Your money is held safely until the service is done. Come back here to rate them.' },
    { scene: 'calendar', title: 'This is the Bookings tab', text: 'You can always get back here from the bottom bar.', tab: 1, tabLabel: 'Bookings tab' },
  ]),
  '(tabs)/feed': g('Feeds', [
    { scene: 'feed', title: 'Inspiration feed', text: 'Scroll photos and videos posted by providers. Like, comment and follow the ones you love.' },
    { scene: 'booking', title: 'Found a style you like?', text: 'Open the post and tap the provider to see their services and book them.', tab: 2, tabLabel: 'Feeds tab' },
  ]),
  '(tabs)/shop': g('Shop', [
    { scene: 'shop', title: 'Shop beauty products', text: 'Browse products from providers and the iStylist store. Bundles give you several items at one price.' },
    { scene: 'wallet', title: 'Add to cart and pay', text: 'Add items to your cart, check out and track your order from your orders list.', tab: 3, tabLabel: 'Shop tab' },
  ]),
  '(tabs)/wallet': g('Wallet', [
    { scene: 'wallet', title: 'Your wallet', text: 'See your balance and your payment history. Use Top up to add money and pay faster.', key: 'topup', keyLabel: 'Tap Top up to add money' },
    { scene: 'shield', title: 'Refunds and withdrawals', text: 'Refunds and withdrawals are checked by our team, then sent to your bank. It can take a little time.', tab: 4, tabLabel: 'Wallet tab' },
  ]),
  '(tabs)/profile': g('Your profile', [
    { scene: 'profile', title: 'Your profile', text: 'Change your photo and details, set your location and manage your account here.' },
    { scene: 'shield', title: 'Safety and settings', text: 'Find help, privacy, blocked people and account deletion in the menu below.' },
  ]),
  '(tabs)/search': g('Search', [
    { scene: 'search', title: 'Find a provider', text: 'Type a service or a name. Use the filters to narrow by area, price and rating.' },
    { scene: 'booking', title: 'Open a profile', text: 'Tap a result to see services, photos and reviews, then book.' },
  ]),
  '(tabs)/messages': g('Messages', [
    { scene: 'booking', title: 'Chat with providers', text: 'Ask a question before you book. Keep chats and payments inside iStylist so you stay protected.' },
  ]),
  'provider/[id]': g('Provider profile', [
    { scene: 'profile', title: 'About this provider', text: 'Check their photos, reviews and verification badge before you book.' },
    { scene: 'services', title: 'Pick services', text: 'Tick one or more services, or choose a package, then tap Book.' },
    { scene: 'booking', title: 'Choose a time', text: 'Only free times are shown. Pay to confirm, and your money is held until the service is done.' },
  ]),
  'booking/[providerId]': g('Book', [
    { scene: 'calendar', title: 'Pick a date and time', text: 'Choose a day, then a time. Times that are taken are not shown.' },
    { scene: 'wallet', title: 'Pay safely', text: 'Review the total, then pay by card, transfer or wallet. Your money is held safely until the service is done.' },
  ]),
  'bookings/[id]': g('Booking details', [
    { scene: 'calendar', title: 'Your booking', text: 'See the time, price and status. You can message the provider, reschedule or cancel here.' },
    { scene: 'shield', title: 'SOS and check-in', text: 'Around the appointment time the SOS button appears here. It alerts your emergency contact. The provider checks in with I have arrived and I am safe, and you are told.' },
    { scene: 'shield', title: 'After the service', text: 'When it is done, confirm and leave a review. Something wrong? Report it and our team will help.' },
  ]),
  'shop/[id]': g('Product', [
    { scene: 'shop', title: 'Product details', text: 'Check the photos, price and delivery time, then add it to your cart.' },
  ]),
  'shop/cart': g('Cart', [
    { scene: 'shop', title: 'Your cart', text: 'Change quantities or remove items. Bundles are priced as one.' },
    { scene: 'wallet', title: 'Checkout', text: 'Enter your delivery details and pay. You can track the order afterwards.' },
  ]),
  'shop/orders': g('Shop orders', [
    { scene: 'shop', title: 'Your orders', text: 'Tap an order to see its status and delivery updates.' },
  ]),
  'shop/order/[id]': g('Order details', [
    { scene: 'shop', title: 'Track your order', text: 'The timeline shows each step. Tap Received when it arrives, or report a problem.' },
  ]),
  'wallet/topup': g('Top up', [
    { scene: 'wallet', title: 'Add money', text: 'Enter an amount and pay. Your balance updates when the payment is confirmed.' },
  ]),
  favorites: g('Favorites', [
    { scene: 'booking', title: 'Your favorites', text: 'Providers you saved are here, so you can book them again quickly.' },
  ]),
  notifications: g('Notifications', [
    { scene: 'shield', title: 'Your updates', text: 'Booking changes, payments and messages show up here. Tap one to open it.' },
  ]),
  'chat/list': g('Chats', [
    { scene: 'booking', title: 'Your conversations', text: 'Tap a chat to continue. Keep everything inside iStylist so you are protected.' },
  ]),
  'party/index': g('Group bookings', [
    { scene: 'group', title: 'Group bookings', text: 'Plan a wedding or event. Add people and services, and each person accepts their own part.' },
  ]),
  'party/new': g('New group booking', [
    { scene: 'group', title: 'Start a group', text: 'Add the people, pick services and a date. We check the provider is free before you send.' },
  ]),
  'party/[id]': g('Group booking', [
    { scene: 'group', title: 'Track your group', text: 'See who accepted, who is waiting and what is paid.' },
  ]),
  'events/index': g('Events', [
    { scene: 'calendar', title: 'Events', text: 'Find events, get your ticket and show it at the door.' },
  ]),
  'settings/index': g('Settings', [
    { scene: 'profile', title: 'Settings', text: 'Edit your profile, payout details, privacy and safety. The App tour and How it works are here too.' },
  ]),
  'settings/edit-profile': g('Edit profile', [
    { scene: 'profile', title: 'Edit your details', text: 'Update your name, photo and contact details, then save.' },
  ]),
  'settings/payout': g('Payout details', [
    { scene: 'wallet', title: 'Your bank details', text: 'Add the account where your refunds or earnings should be sent. Check the name and number carefully.' },
  ]),
  'settings/help': g('Help center', [
    { scene: 'shield', title: 'Get help', text: 'Read answers to common questions, or contact support if you still need help.' },
  ]),
  'settings/feedback': g('Send feedback', [
    { scene: 'shield', title: 'Tell us what you think', text: 'Pick a topic, tap the stars, and write your message. We read every one and use it to improve iStylist.' },
  ]),
  'settings/safety': g('Safety', [
    { scene: 'shield', title: 'Stay safe', text: 'Read our safety tips, add emergency contacts and learn how to report a problem.' },
  ]),

  // ---------- provider ----------
  '(provider)/dashboard': g('Dashboard', [
    { scene: 'booking', title: 'Your business at a glance', text: 'See new bookings, earnings and what needs your attention today.' },
  ]),
  '(provider)/bookings': g('Bookings', [
    { scene: 'booking', title: 'Handle bookings', text: 'Accept new requests, serve your client, then mark the booking complete so you get paid.', tab: 1, tabLabel: 'Bookings tab' },
    { scene: 'clock', title: 'Keep your times up to date', text: 'If you cannot make a time, reschedule early and tell the client.' },
  ]),
  '(provider)/feed': g('Feed', [
    { scene: 'feed', title: 'Show your work', text: 'Post photos and videos of your work. Good posts bring new clients.', tab: 2, tabLabel: 'Feeds tab' },
  ]),
  '(provider)/shop': g('Your shop', [
    { scene: 'shop', title: 'Sell products', text: 'Add products with clear photos and prices. Bundles let you sell several items at one price.', tab: 3, tabLabel: 'Shop tab' },
    { scene: 'booking', title: 'Orders and stock', text: 'New orders appear in Orders. Stock goes down automatically after payment.' },
  ]),
  '(provider)/wallet': g('Wallet', [
    { scene: 'wallet', title: 'Your earnings', text: 'Earnings land here after a booking is completed. iStylist takes 7% per booking.', tab: 4, tabLabel: 'Wallet tab' },
    { scene: 'wallet', title: 'Tips', text: 'Customers can tip you after a booking or job. Tips land here with no commission. Tips received shows each note and who it was for, which helps when you have several staff.' },
    { scene: 'shield', title: 'Withdraw', text: 'Tap Withdraw to request a payout. A flat 100 naira fee applies and our team sends it to your bank.', key: 'withdraw', keyLabel: 'Tap Withdraw to get paid' },
    { scene: 'wallet', title: 'Earnings statement', text: 'Scroll down for your monthly statement: your sales, iStylist\'s fee, any VAT on that fee and what you received. Use the arrows to change month.' },
  ]),
  '(provider)/profile': g('Your profile', [
    { scene: 'profile', title: 'Your business profile', text: 'A clear photo, details and a verified ID get you more bookings.' },
    { scene: 'services', title: 'Set up your business', text: 'From here, open Services, Packages, Hours, Staff and more.' },
  ]),
  '(provider)/services': g('Services', [
    { scene: 'services', title: 'Your services', text: 'List each service with a price and how long it takes. Tap Add service to create one.', key: 'addservice', keyLabel: 'Tap here to add a service' },
    { scene: 'booking', title: 'Keep it accurate', text: 'Customers book exactly what you list, so check prices and durations.' },
  ]),
  'custom-request/new': g('Request (Custom)', [
    { scene: 'search', title: 'Describe what you need', text: 'Pick the service, add a title and details, then your area, budget and date if you have them.' },
    { scene: 'feed', title: 'Add a mood board', text: 'Attach photos or a short video of the look you want. Providers see them and can offer a better price.' },
    { scene: 'booking', title: 'Send it', text: 'Your request goes to every provider who offers that service. Offers appear on your request page.' },
  ]),
  'custom-requests': g('Custom requests', [
    { scene: 'booking', title: 'Your custom requests', text: 'Customers see their requests and how many offers each has. Providers see Requests for you, and My offers for the ones they applied to.' },
    { scene: 'wallet', title: 'Providers: payout account', text: 'Add your payout account first, then tap a request and apply with your price.' },
  ]),
  'custom-requests/[id]': g('Custom request', [
    { scene: 'booking', title: 'Offers and chat', text: 'Customers compare prices, chat with each provider, then Accept the ones they like. Providers apply once and can update their offer.' },
    { scene: 'shield', title: 'Book safely', text: 'After you accept, tap Pay & book. A deposit goes to the provider to start and the balance is held until the job is delivered, then released. Requests expire after 14 days; tap Extend to keep one open. Phone numbers and links can not be shared in chat.' },
  ]),
  'events/requests': g('Event requests', [
    { scene: 'booking', title: 'Event requests', text: 'Planners see new requests here and reply with a price and deposit. Customers see their quotes and can accept or decline them.' },
  ]),
  '(provider)/travel-rates': g('Travel fees', [
    { scene: 'clock', title: 'Nearby visits', text: 'Set how far you travel from your location and your fee for each km. Leave the range blank if you only travel to set destinations.' },
    { scene: 'booking', title: 'Flat-rate destinations', text: 'Add places such as Lagos or Abuja with one flat fee each. Customers pick a destination when they book a home visit.' },
  ]),
  '(provider)/media-kit': g('Media kit', [
    { scene: 'feed', title: 'Build your media kit', text: 'Add your social links, follower counts and portfolio. Clients see it on your profile before they book.' },
  ]),
  '(provider)/workspace': g('Workspace', [
    { scene: 'booking', title: 'Your workspace', text: 'Manage your projects, clients and deliveries in one place.' },
  ]),
  '(provider)/packages': g('Packages', [
    { scene: 'services', title: 'Bundle services', text: 'Combine several services into one package at one price. It helps you sell more.' },
  ]),
  '(provider)/availability': g('Hours', [
    { scene: 'clock', title: 'Set your hours', text: 'Choose the days and times you work. Customers can only book times you are free.' },
  ]),
  '(provider)/staff': g('Staff', [
    { scene: 'profile', title: 'Your team', text: 'Add staff so clients can book a specific person and you can manage their time.' },
  ]),
  '(provider)/kyc': g('Verify your ID', [
    { scene: 'shield', title: 'Get verified', text: 'Upload a valid ID and a clear photo. Verified providers are trusted more and get more bookings.' },
  ]),
  '(provider)/portfolio': g('Portfolio', [
    { scene: 'feed', title: 'Show your best work', text: 'Add clear photos of your work. A good portfolio builds trust before the first booking.' },
  ]),
  '(provider)/reviews': g('Reviews', [
    { scene: 'booking', title: 'Your reviews', text: 'Read what clients say. Reply politely, and keep your service great to stay highly rated.' },
  ]),
  '(provider)/orders': g('Shop orders', [
    { scene: 'shop', title: 'Orders to fulfil', text: 'Prepare each order and update its status so the buyer can follow it.' },
  ]),
  '(provider)/shop-bundles': g('Shop bundles', [
    { scene: 'shop', title: 'Sell bundles', text: 'Group several products into one bundle with one price.' },
  ]),
  '(provider)/shop-payouts': g('Shop payouts', [
    { scene: 'wallet', title: 'Shop earnings', text: 'See what you earned from shop sales and what has been paid out.' },
  ]),
  '(provider)/withdraw': g('Withdraw', [
    { scene: 'wallet', title: 'Request a withdrawal', text: 'Enter the amount and confirm your bank details. A flat 100 naira fee applies and our team sends it to your bank.' },
  ]),
  '(provider)/growth': g('Growth', [
    { scene: 'shield', title: 'Grow your business', text: 'Tips and tools to get more views and more bookings.' },
  ]),
  '(provider)/messages': g('Messages', [
    { scene: 'booking', title: 'Chat with clients', text: 'Reply quickly. Keep chats inside iStylist so you are protected.' },
  ]),
  '(provider)/create-post': g('New post', [
    { scene: 'feed', title: 'Create a post', text: 'Add a photo or video and a short caption, then share it to the feed.' },
  ]),
};

// Creators (content creators) get their own wording on the screens they use most.
export const CREATOR_GUIDES: Record<string, ScreenGuide> = {
  '(provider)/dashboard': g('Creator dashboard', [
    { scene: 'booking', title: 'Your projects at a glance', text: 'See new project requests, work waiting for delivery and your earnings.' },
    { scene: 'feed', title: 'Keep your media kit fresh', text: 'Update your links, followers and portfolio so clients choose you.' },
  ]),
  '(provider)/services': g('Packages', [
    { scene: 'services', title: 'Your content packages', text: 'Add videos, photography, event coverage, brand promotion, editing or monthly content, with your price for each.' },
  ]),
  '(provider)/bookings': g('Projects', [
    { scene: 'booking', title: 'Projects and briefs', text: 'Read the client brief, accept, then submit links to your finished work. You are paid when the client approves. Two revisions are included.' },
    { scene: 'shield', title: 'On location?', text: 'For in-person jobs, open the booking and use I have arrived and I am safe. SOS is there if you need it.' },
  ]),
  '(provider)/profile': g('Your creator profile', [
    { scene: 'profile', title: 'Your creator profile', text: 'Keep your photo, bio and location current, and add your media kit.' },
    { scene: 'shield', title: 'Verify and get paid', text: 'Complete KYC to unlock withdrawals and build trust with clients.' },
  ]),
};

export const guideFor = (key: string, isCreator = false): ScreenGuide | undefined =>
  (isCreator ? CREATOR_GUIDES[key] : undefined) || SCREEN_GUIDES[key] || SCREEN_GUIDES[`${key}/index`];
