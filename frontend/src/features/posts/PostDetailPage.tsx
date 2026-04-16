import { useState, useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { postsApi } from '../../services/posts'
import { bookmarksApi } from '../../services/bookmarks'
import { api } from '../../lib/api'
import Avatar from '../../components/ui/Avatar'
import TopicBadge from '../../components/ui/TopicBadge'
import CommentItem from './CommentItem'
import { PostCardSkeleton, CommentSkeleton } from '../../components/ui/Skeleton'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import type { Comment } from '../../services/types'

function timeAgo(dateStr: string) {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = Math.floor((now - then) / 1000)
  if (diff < 60) return `${diff}s trước`
  if (diff < 3600) return `${Math.floor(diff / 60)}p trước`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h trước`
  return `${Math.floor(diff / 86400)}d trước`
}

export default function PostDetailPage() {
  const { postId } = useParams<{ postId: string }>()
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const likeInFlightRef = useRef(false)
  const bookmarkInFlightRef = useRef(false)

  const [commentContent, setCommentContent] = useState('')
  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(0)
  const [bookmarked, setBookmarked] = useState(false)

  const { data: post, isLoading } = useQuery({
    queryKey: ['post', postId],
    queryFn: () => postsApi.getPost(Number(postId)),
    enabled: !!postId,
  })

  const { data: likeStatus } = useQuery({
    queryKey: ['like-status', postId],
    queryFn: () =>
      api.get<{ liked: boolean }>(`/likes/posts/${postId}/status/`).then(r => r.data),
    enabled: !!postId && !!user,
    staleTime: 300000,
    retry: 1,
  })

  useEffect(() => {
    if (!user) {
      setLiked(false)
      return
    }
    if (likeStatus) {
      setLiked(likeStatus.liked)
    }
  }, [likeStatus, user])

  useEffect(() => {
    if (post) setLikeCount(post.likes_count)
  }, [post])

  const { data: commentsData, isLoading: loadingComments } = useQuery({
    queryKey: ['comments', postId],
    queryFn: () => postsApi.getComments(Number(postId)),
    enabled: !!postId,
  })

  const comments = commentsData?.comments ?? []

  const commentMutation = useMutation({
    mutationFn: (data: { content: string; parentId?: number }) =>
      postsApi.createComment(Number(postId), data.content, data.parentId),
    onSuccess: () => {
      setCommentContent('')
      queryClient.invalidateQueries({ queryKey: ['comments', postId] })
      queryClient.invalidateQueries({ queryKey: ['post', postId] })
      showToast('Bình luận thành công!', 'success')
    },
    onError: (error: any) => {
      showToast(error?.response?.data?.detail || 'Gửi bình luận thất bại', 'error')
    },
  })

  const editCommentMutation = useMutation({
    mutationFn: ({ commentId, content }: { commentId: number; content: string }) =>
      postsApi.updateComment(Number(postId), commentId, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', postId] })
      showToast('Đã cập nhật bình luận', 'success')
    },
    onError: (error: any) => {
      showToast(error?.response?.data?.detail || 'Sửa bình luận thất bại', 'error')
    },
  })

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: number) => postsApi.deleteComment(Number(postId), commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', postId] })
      queryClient.invalidateQueries({ queryKey: ['post', postId] })
      showToast('Đã xóa bình luận', 'success')
    },
    onError: (error: any) => {
      showToast(error?.response?.data?.detail || 'Xóa bình luận thất bại', 'error')
    },
  })

  const likeMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Bạn cần đăng nhập để thích bài viết')
      if (likeInFlightRef.current) return null

      likeInFlightRef.current = true
      const previousLiked = liked

      setLiked(!previousLiked)
      setLikeCount(c => c + (previousLiked ? -1 : 1))

      try {
        if (previousLiked) {
          await postsApi.unlikePost(Number(postId))
        } else {
          await postsApi.likePost(Number(postId))
        }
        return { nextLiked: !previousLiked }
      } catch (error) {
        setLiked(previousLiked)
        setLikeCount(c => c + (previousLiked ? 1 : -1))
        throw error
      } finally {
        likeInFlightRef.current = false
      }
    },
    onSuccess: result => {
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
      queryClient.invalidateQueries({ queryKey: ['post', postId] })
      queryClient.invalidateQueries({ queryKey: ['like-status', postId] })
      queryClient.invalidateQueries({ queryKey: ['feed'] })
    },
  })

  const bookmarkMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Bạn cần đăng nhập để lưu bài viết')
      if (bookmarkInFlightRef.current) return null

      bookmarkInFlightRef.current = true
      const previousBookmarked = bookmarked
      setBookmarked(!previousBookmarked)

      try {
        if (previousBookmarked) {
          await bookmarksApi.unbookmark(Number(postId))
        } else {
          await bookmarksApi.bookmark(Number(postId))
        }
        return { nextBookmarked: !previousBookmarked }
      } catch (error) {
        setBookmarked(previousBookmarked)
        throw error
      } finally {
        bookmarkInFlightRef.current = false
      }
    },
    onSuccess: result => {
      if (!result) return
      showToast(result.nextBookmarked ? 'Đã lưu bài viết' : 'Đã bỏ lưu bài viết', 'success')
    },
    onError: (error: any) => {
      showToast(
        error?.response?.data?.detail || error?.message || 'Không thể lưu bài viết',
        'error'
      )
    },
  })

  if (isLoading) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <PostCardSkeleton />
        <PostCardSkeleton />
      </div>
    )
  }

  if (!post) {
    return <div className="text-center py-8 text-red-500">Bài viết không tồn tại.</div>
  }

  const commentsByParent = new Map<number | null, Comment[]>()

  for (const comment of comments) {
    const key = comment.parent_id ?? null
    if (!commentsByParent.has(key)) {
      commentsByParent.set(key, [])
    }
    commentsByParent.get(key)!.push(comment)
  }

  for (const [, list] of commentsByParent) {
    list.sort((a, b) => a.id - b.id)
  }

  const renderCommentTree = (parentId: number | null, level = 0): React.ReactNode => {
    const children = commentsByParent.get(parentId) ?? []
    if (children.length === 0) return null

    return children.map(comment => (
      <div key={comment.id} className={level === 0 ? '' : 'ml-8 mt-3'}>
        <div className="bg-white dark:bg-dark-card rounded-xl border border-gray-200 dark:border-dark-border p-4 space-y-3">
          <CommentItem
            comment={comment}
            onReply={(replyParentId, content) =>
              commentMutation.mutate({ content, parentId: replyParentId })
            }
            onEdit={(commentId, content) =>
              editCommentMutation.mutate({ commentId, content })
            }
            onDelete={commentId => {
              if (window.confirm('Bạn có chắc muốn xóa bình luận này không?')) {
                deleteCommentMutation.mutate(commentId)
              }
            }}
          />
          {renderCommentTree(comment.id, level + 1)}
        </div>
      </div>
    ))
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <Link to="/feed" className="text-sm text-blue-500 hover:underline">
        ← Quay lại bảng tin
      </Link>

      <div className="bg-white dark:bg-dark-card rounded-xl border border-gray-200 dark:border-dark-border p-5 space-y-3">
        <div className="flex items-center gap-3">
          {post.author && (
            <Link to={`/profile/${post.author.id}`}>
              <Avatar username={post.author.username} avatarUrl={post.author.avatar_url} />
            </Link>
          )}

          <div>
            {post.author && (
              <Link
                to={`/profile/${post.author.id}`}
                className="font-semibold text-gray-900 dark:text-dark-text hover:text-blue-500"
              >
                {post.author.username}
              </Link>
            )}
            <div className="text-xs text-gray-400 dark:text-dark-muted">
              {timeAgo(post.created_at)}
            </div>
          </div>
        </div>

        <p className="text-gray-800 dark:text-dark-text whitespace-pre-wrap">{post.content}</p>

        {post.image_url && (
          <img
            src={post.image_url}
            alt="Post"
            className="w-full max-h-[32rem] rounded-xl object-cover border border-gray-200 dark:border-dark-border"
          />
        )}

        {post.topics.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.topics.map(t => (
              <TopicBadge key={t.id} topic={t} />
            ))}
          </div>
        )}

        <div className="flex items-center gap-4 pt-3 border-t border-gray-100 dark:border-dark-border">
          <button
            onClick={() => likeMutation.mutate()}
            disabled={likeMutation.isPending}
            className={`flex items-center gap-1.5 text-sm transition-colors ${
              liked ? 'text-red-500' : 'text-gray-500 dark:text-dark-muted hover:text-red-400'
            } disabled:opacity-60`}
          >
            <span>{liked ? '❤️' : '🤍'}</span>
            <span>{likeCount}</span>
          </button>

          <span className="text-sm text-gray-400 dark:text-dark-muted">
            💬 {post.comments_count}
          </span>

          <button
            onClick={() => bookmarkMutation.mutate()}
            disabled={bookmarkMutation.isPending}
            className={`ml-auto text-sm transition-colors ${
              bookmarked
                ? 'text-yellow-500'
                : 'text-gray-500 dark:text-dark-muted hover:text-yellow-400'
            } disabled:opacity-60`}
          >
            {bookmarked ? '🔖' : '💾'}
          </button>
        </div>
      </div>

      {user && (
        <div className="bg-white dark:bg-dark-card rounded-xl border border-gray-200 dark:border-dark-border p-4 space-y-3">
          <textarea
            value={commentContent}
            onChange={e => setCommentContent(e.target.value)}
            placeholder="Viết bình luận..."
            className="w-full border border-gray-200 dark:border-dark-border rounded-lg p-3 text-sm resize-none focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text"
            rows={3}
          />
          <div className="flex justify-end">
            <button
              onClick={() => commentMutation.mutate({ content: commentContent })}
              disabled={!commentContent.trim() || commentMutation.isPending}
              className="bg-blue-500 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-600 disabled:opacity-50"
            >
              {commentMutation.isPending ? 'Đang gửi...' : 'Bình luận'}
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {loadingComments && (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <CommentSkeleton key={i} />
            ))}
          </div>
        )}

        {!loadingComments && comments.length === 0 && (
          <div className="text-center py-6 text-gray-400 dark:text-dark-muted">
            Chưa có bình luận nào.
          </div>
        )}

        {renderCommentTree(null)}
      </div>
    </div>
  )
}