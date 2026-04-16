import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { usersApi } from '../../services/users'
import type { PostWithScore, User } from '../../services/types'
import Avatar from '../../components/ui/Avatar'
import PostCard from '../feed/PostCard'
import { ProfileSkeleton, PostCardSkeleton, UserListSkeleton } from '../../components/ui/Skeleton'
import { useAuth } from '../../context/AuthContext'
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll'
import { useToast } from '../../context/ToastContext'

type Tab = 'posts' | 'followers' | 'following'

export default function ProfilePage() {
  const { userId } = useParams<{ userId: string }>()
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<Tab>('posts')
  const [following, setFollowing] = useState(false)

  const followInFlightRef = useRef(false)

  const [postItems, setPostItems] = useState<PostWithScore[]>([])
  const [postCursor, setPostCursor] = useState<string | null>(null)
  const [hasMorePosts, setHasMorePosts] = useState(true)
  const [loadingMorePosts, setLoadingMorePosts] = useState(false)

  const [followersItems, setFollowersItems] = useState<User[]>([])
  const [followersCursor, setFollowersCursor] = useState<string | null>(null)
  const [hasMoreFollowers, setHasMoreFollowers] = useState(true)
  const [loadingMoreFollowers, setLoadingMoreFollowers] = useState(false)

  const [followingItems, setFollowingItems] = useState<User[]>([])
  const [followingCursor, setFollowingCursor] = useState<string | null>(null)
  const [hasMoreFollowing, setHasMoreFollowing] = useState(true)
  const [loadingMoreFollowing, setLoadingMoreFollowing] = useState(false)

  const uid = Number(userId)
  const isOwnProfile = currentUser?.id === uid

  const { data: user, isLoading: userLoading } = useQuery({
    queryKey: ['user', uid],
    queryFn: () => usersApi.getUserProfile(uid),
    enabled: !!uid,
  })

  const { data: followStatus } = useQuery({
    queryKey: ['follow-status', uid],
    queryFn: () => usersApi.getFollowStatus(uid),
    enabled: !!uid && !!currentUser && !isOwnProfile,
    staleTime: 300000,
    retry: 1,
  })

  useEffect(() => {
    if (isOwnProfile) return
    if (!currentUser) {
      setFollowing(false)
      return
    }
    if (followStatus) {
      setFollowing(followStatus.following)
    }
  }, [isOwnProfile, currentUser, followStatus])

  const followMutation = useMutation({
    mutationFn: async () => {
      if (!currentUser) {
        throw new Error('Bạn cần đăng nhập để theo dõi')
      }
      if (followInFlightRef.current) {
        return null
      }

      followInFlightRef.current = true
      const previousFollowing = following

      setFollowing(!previousFollowing)

      try {
        if (previousFollowing) {
          await usersApi.unfollowUser(uid)
        } else {
          await usersApi.followUser(uid)
        }
        return { nextFollowing: !previousFollowing }
      } catch (error) {
        setFollowing(previousFollowing)
        throw error
      } finally {
        followInFlightRef.current = false
      }
    },
    onSuccess: (result) => {
      if (!result) return
      showToast(
        result.nextFollowing ? 'Đã theo dõi người dùng' : 'Đã bỏ theo dõi',
        'success'
      )
    },
    onError: (error: any) => {
      showToast(
        error?.response?.data?.detail || error?.message || 'Không thể theo dõi người dùng',
        'error'
      )
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['follow-status', uid] })
      queryClient.invalidateQueries({ queryKey: ['user', uid] })
      queryClient.invalidateQueries({ queryKey: ['followers', uid] })
      queryClient.invalidateQueries({ queryKey: ['following', uid] })
    },
  })

  const { data: initialPosts, isLoading: loadingPosts } = useQuery({
    queryKey: ['user-posts', uid],
    queryFn: () => usersApi.getUserPosts(uid),
    enabled: tab === 'posts' && !!uid,
  })

  const { data: initialFollowers, isLoading: loadingFollowers } = useQuery({
    queryKey: ['followers', uid],
    queryFn: () => usersApi.getFollowers(uid),
    enabled: tab === 'followers' && !!uid,
  })

  const { data: initialFollowing, isLoading: loadingFollowing } = useQuery({
    queryKey: ['following', uid],
    queryFn: () => usersApi.getFollowing(uid),
    enabled: tab === 'following' && !!uid,
  })

  useEffect(() => {
    if (initialPosts) {
      setPostItems(initialPosts.items as PostWithScore[])
      setPostCursor(initialPosts.next_cursor)
      setHasMorePosts(initialPosts.next_cursor !== null)
    }
  }, [initialPosts])

  useEffect(() => {
    if (initialFollowers) {
      setFollowersItems(initialFollowers.items)
      setFollowersCursor(initialFollowers.next_cursor)
      setHasMoreFollowers(initialFollowers.next_cursor !== null)
    }
  }, [initialFollowers])

  useEffect(() => {
    if (initialFollowing) {
      setFollowingItems(initialFollowing.items)
      setFollowingCursor(initialFollowing.next_cursor)
      setHasMoreFollowing(initialFollowing.next_cursor !== null)
    }
  }, [initialFollowing])

  const loadMorePosts = useCallback(async () => {
    if (!postCursor || !hasMorePosts || loadingMorePosts) return
    setLoadingMorePosts(true)
    try {
      const data = await usersApi.getUserPosts(uid, postCursor)
      setPostItems(prev => [...prev, ...(data.items as PostWithScore[])])
      setPostCursor(data.next_cursor)
      setHasMorePosts(data.next_cursor !== null)
    } finally {
      setLoadingMorePosts(false)
    }
  }, [uid, postCursor, hasMorePosts, loadingMorePosts])

  const loadMoreFollowers = useCallback(async () => {
    if (!followersCursor || !hasMoreFollowers || loadingMoreFollowers) return
    setLoadingMoreFollowers(true)
    try {
      const data = await usersApi.getFollowers(uid, followersCursor)
      setFollowersItems(prev => [...prev, ...data.items])
      setFollowersCursor(data.next_cursor)
      setHasMoreFollowers(data.next_cursor !== null)
    } finally {
      setLoadingMoreFollowers(false)
    }
  }, [uid, followersCursor, hasMoreFollowers, loadingMoreFollowers])

  const loadMoreFollowing = useCallback(async () => {
    if (!followingCursor || !hasMoreFollowing || loadingMoreFollowing) return
    setLoadingMoreFollowing(true)
    try {
      const data = await usersApi.getFollowing(uid, followingCursor)
      setFollowingItems(prev => [...prev, ...data.items])
      setFollowingCursor(data.next_cursor)
      setHasMoreFollowing(data.next_cursor !== null)
    } finally {
      setLoadingMoreFollowing(false)
    }
  }, [uid, followingCursor, hasMoreFollowing, loadingMoreFollowing])

  const lastPostRef = useInfiniteScroll({
    hasMore: hasMorePosts,
    loading: loadingMorePosts,
    onLoadMore: loadMorePosts,
  })

  const lastFollowerRef = useInfiniteScroll({
    hasMore: hasMoreFollowers,
    loading: loadingMoreFollowers,
    onLoadMore: loadMoreFollowers,
  })

  const lastFollowingRef = useInfiniteScroll({
    hasMore: hasMoreFollowing,
    loading: loadingMoreFollowing,
    onLoadMore: loadMoreFollowing,
  })

  if (userLoading) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <ProfileSkeleton />
      </div>
    )
  }

  if (!user) {
    return <div className="text-center py-8 text-red-500">Người dùng không tồn tại.</div>
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'posts', label: 'Bài viết' },
    { key: 'followers', label: 'Người theo dõi' },
    { key: 'following', label: 'Đang theo dõi' },
  ]

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="bg-white dark:bg-dark-card rounded-xl border border-gray-200 dark:border-dark-border p-6">
        <div className="flex items-center gap-4">
          <Avatar username={user.username} avatarUrl={user.avatar_url} size="lg" />

          <div className="flex-1">
            <h1 className="text-xl font-bold text-gray-900 dark:text-dark-text">
              {user.username}
            </h1>
            <p className="text-sm text-gray-500 dark:text-dark-muted">{user.email}</p>
            {user.date_of_birth && (
              <p className="text-xs text-gray-400 dark:text-dark-muted mt-1">
                Sinh nhật: {user.date_of_birth}
              </p>
            )}
          </div>

          {!isOwnProfile && (
            <button
              onClick={() => followMutation.mutate()}
              disabled={followMutation.isPending}
              className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-60 ${
                following
                  ? 'bg-gray-100 dark:bg-dark-border text-gray-700 dark:text-dark-text hover:bg-gray-200 dark:hover:bg-dark-bg'
                  : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
            >
              {followMutation.isPending ? 'Đang xử lý...' : following ? 'Đã theo dõi' : 'Theo dõi'}
            </button>
          )}
        </div>

        <div className="flex gap-6 mt-4 pt-4 border-t border-gray-100 dark:border-dark-border">
          <button className="text-center" onClick={() => setTab('posts')}>
            <div className={`text-lg font-bold ${tab === 'posts' ? 'text-blue-500' : 'text-gray-900 dark:text-dark-text'}`}>
              {user.posts_count ?? '-'}
            </div>
            <div className="text-xs text-gray-400 dark:text-dark-muted">Bài viết</div>
          </button>

          <button className="text-center" onClick={() => setTab('followers')}>
            <div className={`text-lg font-bold ${tab === 'followers' ? 'text-blue-500' : 'text-gray-900 dark:text-dark-text'}`}>
              {user.followers_count ?? '-'}
            </div>
            <div className="text-xs text-gray-400 dark:text-dark-muted">Người theo dõi</div>
          </button>

          <button className="text-center" onClick={() => setTab('following')}>
            <div className={`text-lg font-bold ${tab === 'following' ? 'text-blue-500' : 'text-gray-900 dark:text-dark-text'}`}>
              {user.following_count ?? '-'}
            </div>
            <div className="text-xs text-gray-400 dark:text-dark-muted">Đang theo dõi</div>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-dark-card rounded-xl border border-gray-200 dark:border-dark-border">
        <div className="flex border-b border-gray-200 dark:border-dark-border">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                tab === t.key
                  ? 'text-blue-500 border-b-2 border-blue-500'
                  : 'text-gray-500 dark:text-dark-muted hover:text-gray-700 dark:hover:text-dark-text'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4">
          {tab === 'posts' && (
            <div className="space-y-3">
              {loadingPosts && [...Array(2)].map((_, i) => <PostCardSkeleton key={i} />)}

              {!loadingPosts && postItems.length === 0 && (
                <div className="text-center py-8 text-gray-400 dark:text-dark-muted">
                  Chưa có bài viết nào.
                </div>
              )}

              {postItems.map((post, idx) => (
                <div key={post.id} ref={idx === postItems.length - 1 ? lastPostRef : undefined}>
                  <PostCard post={{ ...post, feed_score: post.feed_score ?? 0 }} />
                </div>
              ))}

              {loadingMorePosts && <PostCardSkeleton />}
            </div>
          )}

          {tab === 'followers' && (
            <div className="space-y-3">
              {loadingFollowers && <UserListSkeleton count={4} />}

              {!loadingFollowers && followersItems.length === 0 && (
                <div className="text-center py-8 text-gray-400 dark:text-dark-muted">
                  Chưa có người theo dõi nào.
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                {followersItems.map((u, idx) => (
                  <Link
                    key={u.id}
                    ref={idx === followersItems.length - 1 ? lastFollowerRef : undefined}
                    to={`/profile/${u.id}`}
                    className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
                  >
                    <Avatar username={u.username} avatarUrl={u.avatar_url} size="sm" />
                    <div className="min-w-0">
                      <div className="font-medium text-gray-900 dark:text-dark-text truncate text-sm">
                        {u.username}
                      </div>
                      <div className="text-xs text-gray-400 dark:text-dark-muted truncate">
                        {u.email}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {loadingMoreFollowers && <UserListSkeleton count={2} />}
            </div>
          )}

          {tab === 'following' && (
            <div className="space-y-3">
              {loadingFollowing && <UserListSkeleton count={4} />}

              {!loadingFollowing && followingItems.length === 0 && (
                <div className="text-center py-8 text-gray-400 dark:text-dark-muted">
                  Chưa theo dõi ai.
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                {followingItems.map((u, idx) => (
                  <Link
                    key={u.id}
                    ref={idx === followingItems.length - 1 ? lastFollowingRef : undefined}
                    to={`/profile/${u.id}`}
                    className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
                  >
                    <Avatar username={u.username} avatarUrl={u.avatar_url} size="sm" />
                    <div className="min-w-0">
                      <div className="font-medium text-gray-900 dark:text-dark-text truncate text-sm">
                        {u.username}
                      </div>
                      <div className="text-xs text-gray-400 dark:text-dark-muted truncate">
                        {u.email}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {loadingMoreFollowing && <UserListSkeleton count={2} />}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}