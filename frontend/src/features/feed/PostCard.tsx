import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { postsApi } from '../../services/posts'
import { bookmarksApi } from '../../services/bookmarks'
import type { LikeStatus, PostWithScore } from '../../services/types'
import Avatar from '../../components/ui/Avatar'
import TopicBadge from '../../components/ui/TopicBadge'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

type Props = {
  post: PostWithScore
}

function timeAgo(dateStr: string) {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = Math.floor((now - then) / 1000)

  if (diff < 60) return `${diff}s`
  if (diff < 3600) return `${Math.floor(diff / 60)}p`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`
  return `${Math.floor(diff / 86400)}d`
}

export default function PostCard({ post }: Props) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(post.likes_count)
  const [bookmarked, setBookmarked] = useState(false)

  const likeInFlightRef = useRef(false)
  const bookmarkInFlightRef = useRef(false)

  const postUrl = useMemo(() => `/posts/${post.id}`, [post.id])

  const { data: likeStatus } = useQuery({
    queryKey: ['like-status', post.id],
    queryFn: () =>
      api.get<LikeStatus>(`/likes/posts/${post.id}/status/`).then(r => r.data),
    enabled: !!user,
    staleTime: 300000,
    retry: 1,
  })

  useEffect(() => {
    setLikeCount(post.likes_count)
  }, [post.likes_count])

  useEffect(() => {
    if (!user) {
      setLiked(false)
      return
    }
    if (likeStatus) {
      setLiked(likeStatus.liked)
    }
  }, [user, likeStatus])

  const likeMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        throw new Error('Bạn cần đăng nhập để thích bài viết')
      }
      if (likeInFlightRef.current) {
        return null
      }

      likeInFlightRef.current = true
      const previousLiked = liked

      // optimistic update controlled
      setLiked(!previousLiked)
      setLikeCount(c => c + (previousLiked ? -1 : 1))

      try {
        if (previousLiked) {
          await postsApi.unlikePost(post.id)
        } else {
          await postsApi.likePost(post.id)
        }
        return { nextLiked: !previousLiked }
      } catch (error: any) {
        // rollback
        setLiked(previousLiked)
        setLikeCount(c => c + (previousLiked ? 1 : -1))
        throw error
      } finally {
        likeInFlightRef.current = false
      }
    },
    onSuccess: (result) => {
      if (!result) return
      showToast(result.nextLiked ? 'Đã tim bài viết' : 'Đã bỏ tim bài viết', 'success')
    },
    onError: (error: any) => {
      showToast(
        error?.response?.data?.detail || error?.message || 'Không thể thích bài viết',
        'error'
      )
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['feed'] })
      queryClient.invalidateQueries({ queryKey: ['post', String(post.id)] })
      queryClient.invalidateQueries({ queryKey: ['like-status', post.id] })
    },
  })

  const bookmarkMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        throw new Error('Bạn cần đăng nhập để lưu bài viết')
      }
      if (bookmarkInFlightRef.current) {
        return null
      }

      bookmarkInFlightRef.current = true
      const previousBookmarked = bookmarked
      setBookmarked(!previousBookmarked)

      try {
        if (previousBookmarked) {
          await bookmarksApi.unbookmark(post.id)
        } else {
          await bookmarksApi.bookmark(post.id)
        }
        return { nextBookmarked: !previousBookmarked }
      } catch (error) {
        setBookmarked(previousBookmarked)
        throw error
      } finally {
        bookmarkInFlightRef.current = false
      }
    },
    onSuccess: (result) => {
      if (!result) return
      showToast(result.nextBookmarked ? 'Đã lưu bài viết' : 'Đã bỏ lưu bài viết', 'success')
    },
    onError: (error: any) => {
      showToast(
        error?.response?.data?.detail || error?.message || 'Không thể lưu bài viết',
        'error'
      )
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] })
      queryClient.invalidateQueries({ queryKey: ['bookmark-status', post.id] })
    },
  })

  return (
    <article className="bg-white dark:bg-dark-card rounded-xl border border-gray-200 dark:border-dark-border p-4">
      <div className="flex items-start gap-3">
        <Link to={`/profile/${post.author?.id}`}>
          <Avatar
            username={post.author?.username || 'User'}
            avatarUrl={post.author?.avatar_url}
            size="sm"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              to={`/profile/${post.author?.id}`}
              className="font-semibold text-gray-900 dark:text-dark-text hover:text-blue-500"
            >
              {post.author?.username}
            </Link>

            <span className="text-xs text-gray-400 dark:text-dark-muted">
              · {timeAgo(post.created_at)}
            </span>
          </div>

          <Link to={postUrl} className="block mt-2">
            <p className="text-sm text-gray-800 dark:text-dark-text whitespace-pre-wrap">
              {post.content}
            </p>

            {post.image_url && (
              <img
                src={post.image_url}
                alt="Post"
                className="mt-3 w-full max-h-96 rounded-xl object-cover border border-gray-200 dark:border-dark-border"
              />
            )}
          </Link>

          {post.topics?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {post.topics.map(topic => (
                <TopicBadge key={topic.id} topic={topic} />
              ))}
            </div>
          )}

          <div className="flex items-center gap-4 mt-4 pt-3 border-t border-gray-100 dark:border-dark-border">
            <button
              onClick={() => likeMutation.mutate()}
              disabled={likeMutation.isPending}
              title={user ? (liked ? 'Bỏ tim' : 'Thích bài viết') : 'Bạn cần đăng nhập'}
              className={`flex items-center gap-1.5 text-sm transition-colors ${
                liked
                  ? 'text-red-500'
                  : 'text-gray-500 dark:text-dark-muted hover:text-red-400'
              } disabled:opacity-60`}
            >
              <span>{liked ? '❤️' : '🤍'}</span>
              <span>{likeCount}</span>
            </button>

            <Link
              to={postUrl}
              className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-dark-muted hover:text-blue-500"
            >
              <span>💬</span>
              <span>{post.comments_count}</span>
            </Link>

            <button
              onClick={() => bookmarkMutation.mutate()}
              disabled={bookmarkMutation.isPending}
              title={user ? (bookmarked ? 'Bỏ lưu' : 'Lưu bài viết') : 'Bạn cần đăng nhập'}
              className={`ml-auto text-sm transition-colors ${
                bookmarked
                  ? 'text-yellow-500'
                  : 'text-gray-500 dark:text-dark-muted hover:text-yellow-500'
              } disabled:opacity-60`}
            >
              {bookmarked ? '🔖' : '💾'}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}