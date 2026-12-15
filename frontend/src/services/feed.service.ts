import apiService from './api';
import { peopleService } from './people.service';
import { Post, Comment, PaginatedResponse } from '../types';

const normalizePostModeration = (post: Partial<Post> & { approved?: boolean; moderation_status?: string; status?: string }) => {
  const candidate = (post.moderation_status || post.status || '').toLowerCase();
  if (post.is_active === true || post.approved === true || candidate === 'approved') return 'approved';
  if (post.is_active === false || post.approved === false || candidate === 'rejected') return 'rejected';
  return 'pending';
};

const isPubliclyVisiblePost = (post: Partial<Post> & { approved?: boolean; moderation_status?: string; status?: string }) => {
  return normalizePostModeration(post) === 'approved';
};

export const feedService = {
  // Get feed posts. Web backend returns { posts: [...], total, limit, offset }
  async getFeed(params?: { page?: number; per_page?: number }): Promise<PaginatedResponse<Post> & { has_more?: boolean }> {
    const perPage = params?.per_page || 20;
    const pageNo = params?.page || 1;
    // The API pages with limit/offset.
    const response = await apiService.get<any>('/feed/posts', { params: { limit: perPage, offset: (pageNo - 1) * perPage } });
    const posts = Array.isArray(response?.posts) ? response.posts : Array.isArray(response?.data) ? response.data : [];
    // Backend sends provider display_name "Provider" and no photo when users.name
    // is empty; fill both from the stylist directory / profile lookups.
    const enriched = await Promise.all(
      posts.map(async (post: any) => {
        const authId = post.provider_auth_id || post.provider?.auth_id;
        if (!authId) return post;
        const person = await peopleService.getByAuthId(authId).catch(() => null);
        if (!person) return post;
        const current = post.provider?.display_name || post.provider?.business_name || post.provider?.name;
        return {
          ...post,
          provider: {
            ...(post.provider || {}),
            display_name: peopleService.isPlaceholderName(current) ? person.name || current : current,
            photo_url: post.provider?.photo_url || person.avatar,
            is_verified: post.provider?.is_verified === true || person.verified === true,
          },
        };
      })
    );
    // Only show posts that are explicitly approved in the public UI.
    const hasMore = posts.length >= perPage && (response?.total == null || (pageNo - 1) * perPage + posts.length < response.total);
    return {
      has_more: hasMore,
      data: enriched.filter(isPubliclyVisiblePost),
      total: response.total || posts.length || 0,
      page: params?.page || 1,
      per_page: params?.per_page || 20,
      total_pages: Math.ceil((response.total || posts.length || 0) / (params?.per_page || 20)),
    };
  },

  // Only this provider's posts (the profile used to download 100 feed posts and filter them).
  // One post by id (used by shared links)
  async getPost(postId: string | number): Promise<any> {
    return apiService.get<any>(`/feed/posts/${postId}`);
  },

  async getProviderPosts(providerId: string | number, limit = 12): Promise<Post[]> {
    const response = await apiService.get<any>(`/feed/posts/by-provider/${providerId}`, { params: { limit } });
    const posts = Array.isArray(response?.posts) ? response.posts : [];
    return posts.filter(isPubliclyVisiblePost);
  },

  async getModerationPosts(params?: { page?: number; per_page?: number }): Promise<PaginatedResponse<Post>> {
    const response = await apiService.get<any>('/feed/posts', { params });
    const posts = Array.isArray(response?.posts) ? response.posts : Array.isArray(response?.data) ? response.data : [];
    return {
      data: posts.filter((post: any) => normalizePostModeration(post) !== 'approved'),
      total: response.total || posts.length || 0,
      page: params?.page || 1,
      per_page: params?.per_page || 20,
      total_pages: Math.ceil((response.total || posts.length || 0) / (params?.per_page || 20)),
    };
  },

  // Create post
  async createPost(caption: string, image_url?: string, media?: { type?: 'photo' | 'video'; url?: string; urls?: string[]; durationSeconds?: number }): Promise<Post> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error('Not authenticated');
    const duration = media?.durationSeconds;
    if (media?.type === 'video' && (duration == null || duration <= 0 || duration > 10)) {
      throw new Error('Feed videos must be between 0 and 10 seconds.');
    }
    return await apiService.post<Post>(`/feed/posts?auth_id=${authId}`, {
      caption,
      image_url: media?.type === 'video' ? undefined : image_url,
      image_urls: media?.type === 'video' ? undefined : media?.urls,
      video_url: media?.type === 'video' ? media.url || image_url : undefined,
      media_type: media?.type || 'photo',
      video_duration_seconds: media?.type === 'video' ? duration : undefined,
    });
  },

  // Like post
  async likePost(postId: string): Promise<void> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error('Not authenticated');
    return await apiService.post(`/feed/posts/${postId}/like?auth_id=${authId}`);
  },

  // Unlike post
  async unlikePost(postId: string): Promise<void> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error('Not authenticated');
    return await apiService.delete(`/feed/posts/${postId}/like?auth_id=${authId}`);
  },

  // Get post comments
  async getComments(
    postId: string,
    params?: { page?: number; per_page?: number }
  ): Promise<PaginatedResponse<Comment>> {
    const response = await apiService.get<any>(`/feed/posts/${postId}/comments`, {
      params,
    });
    const rawComments = Array.isArray(response) ? response : response?.comments || response?.data || [];
    // Backend returns author_name "Anonymous" when users.name is empty; resolve real names.
    const comments = await Promise.all(
      rawComments.map(async (c: any) => {
        if (!peopleService.isPlaceholderName(c.author_name) || !c.author_auth_id) return c;
        const person = await peopleService.getByAuthId(c.author_auth_id);
        return person?.name ? { ...c, author_name: person.name } : c;
      })
    );
    return {
      data: comments,
      total: response?.total ?? comments.length,
      page: response?.page ?? params?.page ?? 1,
      per_page: response?.per_page ?? params?.per_page ?? comments.length,
      total_pages: response?.total_pages ?? 1,
    };
  },

  // Add comment
  async addComment(postId: string, content: string): Promise<Comment> {
    const authorAuthId = await apiService.getAuthId();
    if (!authorAuthId) throw new Error('Not authenticated');
    // Backend expects the author id as a query param (?auth_id=...), not in the body.
    const response = await apiService.post<any>(`/feed/posts/${postId}/comments?auth_id=${authorAuthId}`, {
      content,
    });
    return response?.comment || response?.data || response;
  },

  async reportPost(postId: string, reason: string, description?: string): Promise<void> {
    const reporterAuthId = await apiService.getAuthId();
    if (!reporterAuthId) throw Object.assign(new Error('Please sign in to report posts.'), { friendlyMessage: 'Please sign in to report posts.' });
    await apiService.post('/reports', {
      reporter_auth_id: reporterAuthId,
      target_id: String(postId),
      target_type: 'post',
      reason,
      description: (description || '').trim() || undefined,
    });
  },

  // Delete post
  async deletePost(postId: string): Promise<void> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error('Not authenticated');
    return await apiService.delete(`/feed/posts/${postId}?auth_id=${authId}`);
  },

  // Update post
  async updatePost(postId: string, caption: string, image_url: string): Promise<Post> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error('Not authenticated');
    return await apiService.put<Post>(`/feed/posts/${postId}?auth_id=${authId}`, { caption, image_url });
  },

  async updatePostModeration(postId: string, action: 'approve' | 'reject'): Promise<void> {
    const authId = await apiService.getAuthId();
    if (!authId) throw new Error('Not authenticated');
    const nextStatus = action === 'approve' ? 'approved' : 'rejected';
    await apiService.put(`/feed/posts/${postId}?auth_id=${authId}`, {
      is_active: action === 'approve',
      moderation_status: nextStatus,
      status: nextStatus,
    });
  },
};

// NOTE: review-related API calls live in src/services/review.service.ts
// (real reviewService, actually imported/used by the app). A dead duplicate
// `reviewService` export used to live here - removed to avoid two
// conflicting sources of truth for the same feature.