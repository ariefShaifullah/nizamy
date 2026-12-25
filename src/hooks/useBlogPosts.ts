import { useState, useEffect, useCallback } from 'react';
import { fetchPosts, fetchPost, fetchCategories, type BlogPost, type BlogPagination, type BlogCategory } from '../utils/blog';

export function useBlogPosts(params?: {
  page?: number;
  per_page?: number;
  category?: string;
  search?: string;
}) {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [pagination, setPagination] = useState<BlogPagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPosts(params);
      setPosts(data.posts);
      setPagination(data.pagination);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat artikel');
    } finally {
      setLoading(false);
    }
  }, [params?.page, params?.per_page, params?.category, params?.search]);

  useEffect(() => {
    load();
  }, [load]);

  return { posts, pagination, loading, error, reload: load };
}

export function useBlogPost(slug: string) {
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchPost(slug)
      .then((data) => {
        if (active) setPost(data);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Artikel tidak ditemukan');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return { post, loading, error };
}

export function useCategories() {
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return { categories, loading };
}
