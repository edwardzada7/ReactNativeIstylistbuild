import { normalizeShopCategoryMetadata } from "../constants/shopCategories";
import { supabase } from "../lib/supabase";
import { ProductReview, ProductReviewsResponse } from "../types";
import apiService from "./api";
import { peopleService } from "./people.service";

export interface Product {
  id: number;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  image_urls: string[] | null;
  stylist_auth_id: string;
  approved: boolean;
  category?: string | null;
  main_category?: string | null;
  subcategory?: string | null;
  featured_collection?: string | null;
  moderation_status?: "pending" | "approved" | "rejected";
  status?: string;
  created_at: string;
  seller_listing_id?: number;
  seller_id?: number;
  seller_name?: string | null;
  seller_type?: "official" | "provider" | "brand_partner" | string | null;
  listing_status?: string | null;
  isMarketplaceListing?: boolean;
  provider_purchase_enabled?: boolean | null;
  provider_purchase_price?: number | null;
}

interface ProviderSeller {
  id: number;
  seller_type: string;
  provider_auth_id: string | null;
}

interface ProductListing {
  id: number;
  product_id: number;
  seller_id: number;
  price: number;
  stock: number;
  status?: string | null;
  provider_purchase_enabled?: boolean | null;
  provider_purchase_price?: number | null;
}

export interface ProviderInventory {
  id: number;
  product_id: number;
  source_listing_id: number;
  quantity: number;
  reserved_quantity?: number | null;
  quantity_allocated_to_listings?: number | null;
  products?: { name?: string; image_urls?: string[] | null } | null;
}

export interface PlatformReferralEarning {
  id: number | string;
  referral_type: string;
  product_id?: number | null;
  order_id?: number | null;
  sale_amount: number;
  earning_amount: number;
  status: string;
  available_at?: string | null;
  created_at: string;
  currency?: string | null;
  product_name?: string | null;
}

interface ShopSeller {
  id: number;
  seller_type?: string | null;
  provider_auth_id?: string | null;
  name?: string | null;
  display_name?: string | null;
  business_name?: string | null;
  seller_name?: string | null;
  status?: string | null;
  is_active?: boolean | null;
}

export interface OrderItemSummary {
  id: number;
  quantity: number;
  price: number;
  product_id?: number;
  products?: { name?: string; image_urls?: string[] | null } | null;
}

export interface Order {
  id: number;
  customer_auth_id: string;
  provider_auth_id?: string | null;
  customer_name?: string | null;
  status: string;
  total_amount: number;
  subtotal?: number | null;
  delivery_fee?: number | null;
  payment_reference?: string | null;
  payment_status?: string | null;
  created_at: string;
  items?: OrderItemSummary[];
  provider_name?: string | null;
}

function normalizeProductCategoryMetadata(product: Partial<Product>): Product {
  const normalized = normalizeShopCategoryMetadata({
    category: product.main_category || product.category,
    subcategory: product.subcategory,
    main_category: product.main_category || product.category,
  });

  return {
    ...(product as Product),
    category: normalized.category ?? product.category ?? null,
    main_category:
      normalized.main_category ??
      product.main_category ??
      product.category ??
      null,
    subcategory: normalized.subcategory ?? product.subcategory ?? null,
    featured_collection: product.featured_collection ?? null,
  } as Product;
}

function isColumnMissingError(error: any): boolean {
  const message = `${error?.message || ""}`.toLowerCase();
  return (
    message.includes("column") &&
    (message.includes("does not exist") ||
      message.includes("not exist") ||
      message.includes("unknown"))
  );
}

/**
 * Shop (Phase 3A). Reuses the EXISTING `products`, `orders`, `order_items`
 * tables exactly as confirmed via the backend audit - no new tables. Reads
 * go straight to Supabase (RLS-verified: customers see only `approved`
 * products; providers can manage their own products via direct
 * insert/update). Order creation goes through the local backend's
 * `/api/shop/orders` bridge because RLS blocks a direct client insert into
 * `orders`/`order_items` (verified: Postgres error 42501).
 */
export const shopService = {
  async getProducts(params?: {
    includeUnapproved?: boolean;
    includeOutOfStock?: boolean;
  }): Promise<Product[]> {
    let query = supabase.from("products").select("*");

    if (!params?.includeUnapproved) {
      query = query.eq("approved", true);
    }

    if (!params?.includeOutOfStock && params?.includeUnapproved) {
      query = query.gt("stock", 0);
    }

    const { data, error } = await query.order("created_at", {
      ascending: false,
    });
    if (error) throw error;
    const products = (data || []).map((product) =>
      normalizeProductCategoryMetadata(product as Product),
    );
    if (params?.includeUnapproved) return products;

    try {
      const [
        { data: listingRows, error: listingError },
        { data: sellerRows, error: sellerError },
      ] = await Promise.all([
        supabase.from("product_listings").select("*"),
        supabase.from("shop_sellers").select("*"),
      ]);
      if (listingError) throw listingError;
      if (sellerError) throw sellerError;

      const sellers = (sellerRows || []) as ShopSeller[];
      const sellersById = new Map(
        sellers.map((seller) => [Number(seller.id), seller]),
      );
      const listings = (listingRows || []) as ProductListing[];
      const listedProductIds = new Set(
        listings.map((listing) => Number(listing.product_id)),
      );
      const productsById = new Map(
        products.map((product) => [Number(product.id), product]),
      );
      const marketplaceProducts = listings.flatMap((listing) => {
        const seller = sellersById.get(Number(listing.seller_id));
        const product = productsById.get(Number(listing.product_id));
        const sellerStatus = String(seller?.status || "").toLowerCase();
        const listingStatus = String(listing.status || "").toLowerCase();
        if (
          !seller ||
          !product ||
          seller.is_active === false ||
          ["inactive", "suspended"].includes(sellerStatus)
        )
          return [];
        if (listingStatus !== "active" || Number(listing.stock) <= 0) return [];

        return [
          normalizeProductCategoryMetadata({
            ...product,
            price: Number(listing.price),
            stock: Number(listing.stock),
            seller_listing_id: Number(listing.id),
            seller_id: Number(listing.seller_id),
            seller_type: seller.seller_type,
            seller_name:
              seller.display_name ||
              seller.business_name ||
              seller.seller_name ||
              seller.name ||
              null,
            listing_status: listing.status,
            // Another provider's product can always be bought by a provider, at the seller's price unless
            // they set a separate provider price. (Official stock still needs Buy for My Shop switched on.)
            provider_purchase_enabled:
              listing.provider_purchase_enabled === true && listing.provider_purchase_price != null
                ? true
                : seller.seller_type === "provider" && Number(listing.price) > 0
                  ? true
                  : listing.provider_purchase_enabled ?? null,
            provider_purchase_price:
              listing.provider_purchase_enabled === true && listing.provider_purchase_price != null
                ? Number(listing.provider_purchase_price)
                : seller.seller_type === "provider" && Number(listing.price) > 0
                  ? Number(listing.price)
                  : null,
            isMarketplaceListing: true,
          }),
        ];
      });

      const legacyProducts = products.filter(
        (product) =>
          !listedProductIds.has(Number(product.id)) &&
          Number(product.stock) > 0,
      );
      return [...marketplaceProducts, ...legacyProducts];
    } catch (sellerError) {
      console.warn(
        "[shop] seller listings unavailable; using legacy products",
        sellerError,
      );
      return products.filter((product) => Number(product.stock) > 0);
    }
  },

  async getProduct(
    id: number,
    sellerListingId?: number,
  ): Promise<Product | null> {
    const products = await this.getProducts();
    return (
      products.find(
        (product) =>
          Number(product.id) === id &&
          (!sellerListingId || product.seller_listing_id === sellerListingId),
      ) || null
    );
  },

  async getProviderProducts(stylistAuthId: string): Promise<Product[]> {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("stylist_auth_id", stylistAuthId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []).map((product) =>
      normalizeProductCategoryMetadata(product as Product),
    );
  },

  async getProviderSeller(
    providerAuthId: string,
  ): Promise<ProviderSeller | null> {
    const { data, error } = await supabase
      .from("shop_sellers")
      .select("id, seller_type, provider_auth_id")
      .eq("seller_type", "provider")
      .eq("provider_auth_id", providerAuthId)
      .maybeSingle();
    if (error) throw error;
    return data as ProviderSeller | null;
  },

  async getProviderShopProducts(providerAuthId: string): Promise<Product[]> {
    const seller = await this.getProviderSeller(providerAuthId);
    const ownProducts = await this.getProviderProducts(providerAuthId);
    if (!seller) return ownProducts;

    const { data: listingRows, error: listingError } = await supabase
      .from("product_listings")
      .select("id, product_id, price, stock, status")
      .eq("seller_id", seller.id);
    if (listingError) throw listingError;

    const listings = (listingRows || []) as ProductListing[];
    if (listings.length === 0) return ownProducts;

    // Resolve the original (source) seller name for each listed product.
    const sourceNames = new Map<number, string>();
    try {
      const { data: sourceListings } = await supabase
        .from("product_listings")
        .select("product_id, seller_id")
        .in("product_id", listings.map((listing) => listing.product_id))
        .neq("seller_id", seller.id);
      const sourceSellerIds = Array.from(
        new Set((sourceListings || []).map((row: any) => Number(row.seller_id))),
      );
      if (sourceSellerIds.length) {
        const { data: sourceSellers } = await supabase
          .from("shop_sellers")
          .select("*")
          .in("id", sourceSellerIds);
        const nameBySeller = new Map<number, string>();
        (sourceSellers || []).forEach((row: any) => {
          const name = row.display_name || row.business_name || row.seller_name || row.name;
          if (name) nameBySeller.set(Number(row.id), name);
        });
        (sourceListings || []).forEach((row: any) => {
          const name = nameBySeller.get(Number(row.seller_id));
          if (name && !sourceNames.has(Number(row.product_id))) sourceNames.set(Number(row.product_id), name);
        });
      }
    } catch {
      // Source seller name is cosmetic; ignore failures.
    }

    const { data: products, error: productsError } = await supabase
      .from("products")
      .select("*")
      .in(
        "id",
        listings.map((listing) => listing.product_id),
      );
    if (productsError) throw productsError;

    const productsById = new Map(
      (products || []).map((product) => [
        Number(product.id),
        product as Product,
      ]),
    );
    const listedProducts = listings.flatMap((listing) => {
      const product = productsById.get(Number(listing.product_id));
      if (!product) return [];
      return [
        normalizeProductCategoryMetadata({
          ...product,
          price: Number(listing.price),
          stock: Number(listing.stock),
          seller_listing_id: listing.id,
          seller_name: sourceNames.get(Number(listing.product_id)) || null,
          listing_status: listing.status,
          isMarketplaceListing: true,
        }),
      ];
    });

    return [...listedProducts, ...ownProducts];
  },

  async addProductToProviderShop(
    product: Product,
  ): Promise<{ added: boolean }> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error("Not authenticated");
    // The server does the write: direct inserts from the app were being refused by the database.
    const res = await apiService.post<{ added: boolean }>("/provider/shop/add-product", { product_id: product.id });
    return { added: Boolean(res?.added) };
  },

  async initializeProviderPurchase(input: {
    listing_id: number;
    quantity: number;
    email: string;
    redirect_url: string;
  }): Promise<any> {
    if (!Number.isInteger(input.quantity) || input.quantity <= 0)
      throw new Error("Quantity must be greater than zero.");
    return apiService.post(
      "/payments/paystack/provider-purchase/initialize",
      input,
    );
  },

  async verifyProviderPurchase(reference: string): Promise<any> {
    return apiService.get("/payments/paystack/provider-purchase/verify", {
      params: { reference },
    });
  },

  async getProviderInventory(): Promise<ProviderInventory[]> {
    return apiService.get<ProviderInventory[]>("/provider/inventory");
  },

  async getProviderReferralEarnings(): Promise<PlatformReferralEarning[]> {
    // Backend has no provider-facing route (only /admin/referrals/earnings),
    // so read the signed-in recipient's own rows directly (RLS: recipient_auth_id = auth.uid()).
    const authId = await apiService.getAuthId();
    if (!authId) return [];
    const { data, error } = await supabase
      .from("platform_referral_earnings")
      .select("*")
      .eq("recipient_auth_id", authId)
      .order("created_at", { ascending: false });
    if (error) {
      throw Object.assign(new Error(error.message), { friendlyMessage: "Could not load referral earnings. Please try again." });
    }
    return (data || []) as PlatformReferralEarning[];
  },

  async listProviderInventory(input: {
    inventory_id: number;
    quantity: number;
    price: number;
  }): Promise<any> {
    if (!Number.isInteger(input.quantity) || input.quantity <= 0)
      throw new Error("Quantity must be greater than zero.");
    return apiService.post("/provider/inventory/list", input);
  },

  async createProduct(input: {
    name: string;
    description: string;
    price: number;
    stock: number;
    image_urls?: string[];
    category?: string | null;
    main_category?: string | null;
    subcategory?: string | null;
    featured_collection?: string | null;
  }): Promise<Product> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error("Not authenticated");

    const payload = {
      name: input.name,
      description: input.description,
      price: input.price,
      stock: input.stock,
      image_urls: input.image_urls,
      stylist_auth_id: authId,
      approved: false,
      ...(input.category ? { category: input.category } : {}),
      ...(input.main_category ? { main_category: input.main_category } : {}),
      ...(input.subcategory ? { subcategory: input.subcategory } : {}),
      ...(input.featured_collection
        ? { featured_collection: input.featured_collection }
        : {}),
    };

    try {
      const { data, error } = await supabase
        .from("products")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return normalizeProductCategoryMetadata(data as Product);
    } catch (error) {
      if (!isColumnMissingError(error)) throw error;
      const {
        main_category,
        subcategory,
        featured_collection,
        ...fallbackPayload
      } = payload;
      const { data, error: fallbackError } = await supabase
        .from("products")
        .insert(fallbackPayload)
        .select()
        .single();
      if (fallbackError) throw fallbackError;
      return normalizeProductCategoryMetadata(data as Product);
    }
  },

  async updateProduct(
    id: number,
    input: Partial<{
      name: string;
      description: string;
      price: number;
      stock: number;
      image_urls: string[];
      approved: boolean;
      category: string | null;
      main_category: string | null;
      subcategory: string | null;
      featured_collection: string | null;
      moderation_status: "pending" | "approved" | "rejected";
      status: string;
    }>,
  ): Promise<void> {
    const payload = { ...input };
    try {
      const { error } = await supabase
        .from("products")
        .update(payload)
        .eq("id", id);
      if (error) throw error;
    } catch (error) {
      if (!isColumnMissingError(error)) throw error;
      const {
        main_category,
        subcategory,
        featured_collection,
        ...fallbackPayload
      } = payload;
      const { error: fallbackError } = await supabase
        .from("products")
        .update(fallbackPayload)
        .eq("id", id);
      if (fallbackError) throw fallbackError;
    }
  },

  async removeListing(listingId: number): Promise<void> {
    const { error } = await supabase.from("product_listings").delete().eq("id", listingId);
    if (error) throw error;
  },

  async deleteProduct(id: number): Promise<void> {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) throw error;
  },

  async createOrder(input: {
    customer_auth_id?: string;
    items: { product_id: number; quantity: number; listing_id?: number }[];
    bundles?: { bundle_id: number; quantity: number }[];
    payment_reference?: string;
    payment_status?: string;
    subtotal?: number;
    delivery_fee?: number;
    total_amount?: number;
    customer_name?: string;
    provider_auth_id?: string;
    order_status?: string;
    payment_method?: string;
    delivery_address?: string;
    shipping_address?: string;
    note?: string;
    currency?: string;
  }): Promise<any> {
    const sanitizedItems = (input.items || []).filter(
      (item) =>
        item &&
        Number.isFinite(item.product_id) &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0,
    );
    const subtotal = Number(input.subtotal ?? 0);
    const deliveryFee = Number(input.delivery_fee ?? 0);
    const totalAmount = Number(input.total_amount ?? subtotal + deliveryFee);

    return await apiService.post("/shop/orders", {
      ...input,
      items: sanitizedItems,
      subtotal: Number.isFinite(subtotal) ? subtotal : 0,
      delivery_fee: Number.isFinite(deliveryFee) ? deliveryFee : 0,
      total_amount: Number.isFinite(totalAmount) ? totalAmount : 0,
      payment_method: (input.payment_method || "paystack").trim() || "paystack",
      delivery_address:
        (input.delivery_address || "").trim() ||
        "Delivery address not provided",
      currency: (input.currency || "NGN").trim().toUpperCase() || "NGN",
    });
  },

  async createGuestOrder(input: {
    guest_name: string;
    guest_email: string;
    guest_phone: string;
    shipping_address: string;
    items: { product_id: number; quantity: number; listing_id?: number }[];
    bundles?: { bundle_id: number; quantity: number }[];
    callback_url: string;
  }): Promise<{ order_id: number; access_token: string; total_amount: number; authorization_url: string; reference: string }> {
    return apiService.post("/shop/guest-orders", input);
  },

  async initializePaystackCheckout(input: {
    amount: number;
    email: string;
    order_id: number | string;
    callback_url: string;
    items?: { product_id: number; quantity: number; listing_id?: number }[];
  }): Promise<{
    status: boolean;
    authorization_url?: string;
    reference?: string;
    message?: string;
  }> {
    const amount = Number(input.amount || 0);
    const orderId = input.order_id != null ? Number(input.order_id) : NaN;
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isFinite(orderId) ||
      orderId <= 0 ||
      !input.email ||
      !input.callback_url
    ) {
      throw new Error(
        "Shop Paystack checkout requires a valid amount, email, order_id, and callback_url.",
      );
    }

    return apiService.post("/payments/paystack/shop/initialize", {
      amount: amount,
      email: input.email,
      order_id: orderId,
      callback_url: input.callback_url,
      items: input.items || [],
    });
  },

  async verifyPaystackCheckout(input: {
    reference: string;
    order_id?: number;
  }): Promise<{ status: string; message?: string; order?: any }> {
    return apiService.get("/payments/paystack/shop/verify", {
      params: {
        reference: input.reference,
        ...(input.order_id ? { order_id: input.order_id } : {}),
      },
    });
  },

  async getMyOrders(): Promise<Order[]> {
    const authId = await apiService.getAuthId();
    if (!authId) return [];
    // Checkout (POST /api/shop/orders) writes to shop_orders / shop_order_items.
    // The legacy "orders" table is still read so older orders keep showing.
    const [shopRes, legacyRes] = await Promise.all([
      supabase.from("shop_orders").select("*").eq("customer_auth_id", authId).order("created_at", { ascending: false }),
      supabase.from("orders").select("*").eq("customer_auth_id", authId).order("created_at", { ascending: false }),
    ]);
    const shopOrders = (shopRes.data || []) as Order[];
    const legacyOrders = (legacyRes.data || []) as Order[];
    if (shopRes.error && legacyRes.error) throw shopRes.error;

    const shopItems = await this.getShopOrderItems(shopOrders.map((o) => o.id));
    const withItems = [
      ...shopOrders.map((order) => ({ ...order, items: shopItems.filter((i) => i.order_id === order.id) })),
      ...(await Promise.all(legacyOrders.map(async (order) => ({ ...order, items: await this.getOrderItems(order.id).catch(() => []) })))),
    ];
    return Promise.all(
      withItems.map(async (order: any) => {
        const sellerAuthId = order.provider_auth_id || order.items?.[0]?.products?.stylist_auth_id;
        const person = sellerAuthId ? await peopleService.getByAuthId(sellerAuthId).catch(() => null) : null;
        return { ...order, provider_auth_id: order.provider_auth_id || sellerAuthId, provider_name: person?.name || null };
      }),
    ).then((list) => list.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))));
  },

  /** Full order + items + customer/seller details for the order detail screen. */
  async getOrderDetails(orderId: number): Promise<any> {
    let order: any = null;
    let items: any[] = [];
    const shop = await supabase.from("shop_orders").select("*").eq("id", orderId).maybeSingle();
    if (shop.data) {
      order = shop.data;
      items = await this.getShopOrderItems([orderId]);
    } else {
      const legacy = await supabase.from("orders").select("*").eq("id", orderId).maybeSingle();
      if (!legacy.data) throw Object.assign(new Error("Order not found"), { friendlyMessage: "Order not found." });
      order = legacy.data;
      items = await this.getOrderItems(orderId).catch(() => []);
    }
    const sellerAuthId = order.provider_auth_id || items[0]?.products?.stylist_auth_id || null;
    const [customerPerson, customerUser, sellerPerson] = await Promise.all([
      order.customer_auth_id ? peopleService.getByAuthId(order.customer_auth_id).catch(() => null) : null,
      order.customer_auth_id ? apiService.get<any>(`/users/by-auth/${order.customer_auth_id}`).catch(() => null) : null,
      sellerAuthId ? peopleService.getByAuthId(sellerAuthId).catch(() => null) : null,
    ]);
    const address = order.shipping_address;
    return {
      ...order,
      items,
      provider_auth_id: sellerAuthId,
      provider_name: sellerPerson?.name || null,
      customer: {
        name: customerPerson?.name || customerUser?.name || address?.full_name || address?.name || null,
        avatar: customerPerson?.avatar || null,
        email: customerUser?.email || address?.email || null,
        phone: customerUser?.phone || address?.phone || address?.phone_number || null,
        address,
      },
    };
  },

  async getShopOrderItems(orderIds: number[]): Promise<any[]> {
    if (!orderIds.length) return [];
    const { data, error } = await supabase
      .from("shop_order_items")
      .select("*, products(name, image_urls, stylist_auth_id)")
      .in("order_id", orderIds);
    if (error) return [];
    return (data || []).map((item: any) => ({ ...item, price: item.unit_price ?? item.price }));
  },

  async getProviderOrders(providerAuthId: string): Promise<Order[]> {
    // shop_orders has no seller column, so find this provider's products in
    // shop_order_items first, then load those orders.
    const { data: itemRows } = await supabase
      .from("shop_order_items")
      .select("*, products!inner(name, image_urls, stylist_auth_id)")
      .eq("products.stylist_auth_id", providerAuthId);
    const items = (itemRows || []).map((item: any) => ({ ...item, price: item.unit_price ?? item.price }));
    const orderIds = Array.from(new Set(items.map((i: any) => i.order_id)));
    let orders: any[] = [];
    if (orderIds.length) {
      const { data } = await supabase.from("shop_orders").select("*").in("id", orderIds).order("created_at", { ascending: false });
      orders = data || [];
    }
    // Legacy orders table (older checkouts).
    const legacy = await supabase.from("orders").select("*").eq("provider_auth_id", providerAuthId);
    const legacyOrders = await Promise.all((legacy.data || []).map(async (o: any) => ({ ...o, items: await this.getOrderItems(o.id).catch(() => []) })));
    const combined = [
      ...orders.map((order) => ({ ...order, provider_auth_id: providerAuthId, items: items.filter((i: any) => i.order_id === order.id) })),
      ...legacyOrders,
    ];
    return Promise.all(
      combined.map(async (order: any) => {
        const person = order.customer_auth_id ? await peopleService.getByAuthId(order.customer_auth_id).catch(() => null) : null;
        return { ...order, customer_name: person?.name || null };
      }),
    );
  },

  async getOrderItems(orderId: number): Promise<any[]> {
    const { data, error } = await supabase
      .from("order_items")
      .select("*, products(name, image_urls)")
      .eq("order_id", orderId);
    if (error) throw error;
    return data || [];
  },

  async updateOrderStatus(orderId: number, status: string, refundTransferRef?: string): Promise<any> {
    return await apiService.patch(`/shop/orders/${orderId}`, { status, ...(refundTransferRef ? { refund_transfer_ref: refundTransferRef } : {}) });
  },

  async requestRefund(orderId: number, reason: string, evidenceUrls: string[] = []): Promise<any> {
    return await apiService.patch(`/shop/orders/${orderId}`, {
      status: 'refund_requested',
      refund_reason: reason,
      ...(evidenceUrls.length ? { refund_evidence_urls: evidenceUrls } : {}),
    });
  },

  async escalateRefund(orderId: number, note: string): Promise<any> {
    return await apiService.patch(`/shop/orders/${orderId}`, { escalate_refund: true, escalation_note: note });
  },

  async declineRefund(orderId: number, reason: string): Promise<any> {
    return await apiService.patch(`/shop/orders/${orderId}`, { decline_refund: true, decline_reason: reason });
  },

  async getProductReviews(productId: number): Promise<ProductReviewsResponse> {
    const raw: any = await apiService.get<ProductReviewsResponse>(
      `/shop/products/${productId}/reviews`,
    );
    // Backend sends reviewer_name / reviewer_auth_id; the UI reads
    // user_full_name / user_avatar. Fill real name + uploaded photo.
    const reviews = await Promise.all(
      (raw?.reviews || []).map(async (review: any) => {
        const person = review.reviewer_auth_id
          ? await peopleService.getByAuthId(review.reviewer_auth_id).catch(() => null)
          : null;
        const backendName = peopleService.isPlaceholderName(review.reviewer_name) ? null : review.reviewer_name;
        return {
          ...review,
          user_full_name: review.user_full_name || backendName || person?.name || null,
          user_avatar: review.user_avatar || person?.avatar || null,
        };
      }),
    );
    const average_rating = Number(raw?.average_rating ?? raw?.avg_rating ?? 0) ||
      (reviews.length ? reviews.reduce((s: number, r: any) => s + (Number(r.rating) || 0), 0) / reviews.length : 0);
    const review_count = Number(raw?.review_count ?? raw?.total_reviews ?? reviews.length) || 0;
    return { ...raw, reviews, average_rating, review_count };
  },

  async createProductReview(
    productId: number,
    input: {
      rating: number;
      review_text: string;
      comment?: string;
      product_id?: number;
      productId?: number | string;
      user_id?: string;
      order_id?: number | null;
      item_id?: number | null;
    },
  ): Promise<ProductReview> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error("Not authenticated");

    const reviewText = String(input.review_text ?? input.comment ?? "").trim();
    const rating = Number(input.rating);
    const normalizedPayload = {
      product_id: Number(input.product_id ?? input.productId ?? productId),
      productId: Number(input.product_id ?? input.productId ?? productId),
      user_id: String(input.user_id ?? authId),
      order_id: input.order_id != null ? Number(input.order_id) : null,
      item_id: input.item_id != null ? Number(input.item_id) : null,
      rating,
      review_text: reviewText,
      comment: reviewText,
    };

    if (
      !Number.isInteger(normalizedPayload.rating) ||
      normalizedPayload.rating < 1 ||
      normalizedPayload.rating > 5
    ) {
      throw new Error("Please select a rating from 1 to 5 stars.");
    }
    if (!normalizedPayload.review_text) {
      throw new Error("Please write a review before submitting.");
    }

    // Backend contract: POST /shop/products/{id}/reviews?auth_id=<uuid>
    // body { rating, comment } (ShopReviewCreate) - auth_id is a required query param.
    return await apiService.post<ProductReview>(
      `/shop/products/${productId}/reviews?auth_id=${encodeURIComponent(authId)}`,
      normalizedPayload,
    );
  },

  async updateProductReview(
    productId: number,
    reviewId: number,
    input: {
      rating: number;
      review_text: string;
      comment?: string;
      product_id?: number;
      productId?: number | string;
      user_id?: string;
      order_id?: number | null;
      item_id?: number | null;
    },
  ): Promise<ProductReview> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error("Not authenticated");

    const reviewText = String(input.review_text ?? input.comment ?? "").trim();
    const rating = Number(input.rating);
    const normalizedPayload = {
      product_id: Number(input.product_id ?? input.productId ?? productId),
      productId: Number(input.product_id ?? input.productId ?? productId),
      user_id: String(input.user_id ?? authId),
      order_id: input.order_id != null ? Number(input.order_id) : null,
      item_id: input.item_id != null ? Number(input.item_id) : null,
      rating,
      review_text: reviewText,
      comment: reviewText,
    };

    if (
      !Number.isInteger(normalizedPayload.rating) ||
      normalizedPayload.rating < 1 ||
      normalizedPayload.rating > 5
    ) {
      throw new Error("Please select a rating from 1 to 5 stars.");
    }
    if (!normalizedPayload.review_text) {
      throw new Error("Please write a review before submitting.");
    }

    return await apiService.patch<ProductReview>(
      `/shop/products/${productId}/reviews/${reviewId}?auth_id=${encodeURIComponent(authId)}`,
      { rating: normalizedPayload.rating, comment: normalizedPayload.comment },
    );
  },

  async deleteProductReview(
    productId: number,
    reviewId: number,
  ): Promise<void> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error("Not authenticated");
    await apiService.delete(`/shop/products/${productId}/reviews/${reviewId}?auth_id=${encodeURIComponent(authId)}`);
  },
};
