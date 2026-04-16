import { useState, useCallback, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { postsApi } from '../../services/posts'
import { usersApi } from '../../services/users'
import { PostCardSkeleton, UserListSkeleton } from '../../components/ui/Skeleton'
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll'
import Avatar from '../../components/ui/Avatar'
import type { Post } from '../../services/types'

type Tab = 'posts' | 'users'

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [activeTab, setActiveTab] = useState<Tab>('posts')
  const [postCursor, setPostCursor] = useState<string | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [hasMorePosts, setHasMorePosts] = useState(true)
  const [isLoadingPosts, setIsLoadingPosts] = useState(false)

  const handleSearchInput = (value: string) => {
    setQuery(value)
    if (!value.trim()) {
      setDebouncedQuery('')
      setPosts([])
      setPostCursor(null)
      setHasMorePosts(true)
    }
  }

  const handleSearchSubmit = () => {
    const trimmed = query.trim()
    setDebouncedQuery(trimmed)
    setPosts([])
    setPostCursor(null)
    setHasMorePosts(true)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearchSubmit()
    }
  }

  const { data: initialPostsData, isLoading: isLoadingPostsInitial } = useQuery({
    queryKey: ['search', 'posts', debouncedQuery],
    queryFn: () => postsApi.searchPosts(debouncedQuery, undefined, 20),
    enabled: debouncedQuery.length > 0 && activeTab === 'posts',
  })

  useEffect(() => {
    if (initialPostsData) {
      setPosts(initialPostsData.items)
      setPostCursor(initialPostsData.next_cursor)
      setHasMorePosts(initialPostsData.next_cursor !== null)
    }
  }, [initialPostsData])

  const loadMorePosts = useCallback(async () => {
    if (!hasMorePosts || !debouncedQuery || isLoadingPosts || !postCursor) return
    setIsLoadingPosts(true)
    try {
      const data = await postsApi.searchPosts(debouncedQuery, postCursor, 20)
      setPosts(prev => [...prev, ...data.items])
      setPostCursor(data.next_cursor)
      setHasMorePosts(data.next_cursor !== null)
    } finally {
      setIsLoadingPosts(false)
    }
  }, [debouncedQuery, postCursor, hasMorePosts, isLoadingPosts])

  const lastPostRef = useInfiniteScroll({
    hasMore: hasMorePosts && !!debouncedQuery,
    loading: isLoadingPosts,
    onLoadMore: loadMorePosts,
  })

  const { data: users, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['search', 'users', debouncedQuery],
    queryFn: () => usersApi.searchUsers(debouncedQuery),
    enabled: debouncedQuery.length > 0 && activeTab === 'users',
  })

  const showInitial = debouncedQuery.length === 0
  const showNoResults =
    debouncedQuery.length > 0 &&
    !isLoadingPostsInitial &&
    activeTab === 'posts' &&
    posts.length === 0

  const showNoUsers =
    debouncedQuery.length > 0 &&
    !isLoadingUsers &&
    activeTab === 'users' &&
    (users?.length ?? 0) === 0

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <h1 className="text-xl font-bold text-gray-800 dark:text-gray-100">Tìm kiếm</h1>

      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={e => handleSearchInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Tìm kiếm bài viết hoặc người dùng..."
          className="flex-1 border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
        />
        <button
          onClick={handleSearchSubmit}
          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors shrink-0"
        >
          🔍
        </button>
      </div>

      {debouncedQuery.length > 0 && (
        <div className="flex gap-1 border-b border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setActiveTab('posts')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'posts'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            Bài viết
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'users'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            Người dùng
          </button>
        </div>
      )}

      {showInitial && (
        <div className="text-center py-12">
          <p className="text-5xl mb-3">🔍</p>
          <p className="text-gray-500 dark:text-gray-400 font-medium">Tìm kiếm bài viết hoặc người dùng</p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Nhấn Enter hoặc nút 🔍 để tìm kiếm</p>
        </div>
      )}

      {activeTab === 'posts' && debouncedQuery.length > 0 && (
        <div className="space-y-4">
          {isLoadingPostsInitial && (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <PostCardSkeleton key={i} />
              ))}
            </div>
          )}

          {showNoResults && (
            <div className="text-center py-12">
              <p className="text-5xl mb-3">📭</p>
              <p className="text-gray-500 dark:text-gray-400 font-medium">Không tìm thấy bài viết nào</p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Thử từ khóa khác</p>
            </div>
          )}

          {!isLoadingPostsInitial && posts.length > 0 && (
            <div className="space-y-4">
              {posts.map((post, idx) => (
                <div key={post.id} ref={idx === posts.length - 1 ? lastPostRef : undefined}>
                  <PostCardSimple post={post} />
                </div>
              ))}
            </div>
          )}

          {isLoadingPosts && posts.length > 0 && (
            <div className="space-y-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <PostCardSkeleton key={i} />
              ))}
            </div>
          )}

          {!hasMorePosts && posts.length > 0 && (
            <p className="text-center text-sm text-gray-400 dark:text-gray-500 py-4">
              Đã hiển thị tất cả kết quả
            </p>
          )}
        </div>
      )}

      {activeTab === 'users' && debouncedQuery.length > 0 && (
        <div className="space-y-3">
          {isLoadingUsers && <UserListSkeleton count={6} />}

          {showNoUsers && (
            <div className="text-center py-12">
              <p className="text-5xl mb-3">👤</p>
              <p className="text-gray-500 dark:text-gray-400 font-medium">Không tìm thấy người dùng nào</p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Thử từ khóa khác</p>
            </div>
          )}

          {users && users.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {users.map(u => (
                <Link
                  key={u.id}
                  to={`/profile/${u.id}`}
                  className="flex items-center gap-3 p-4 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                >
                  <Avatar username={u.username} avatarUrl={u.avatar_url} size="sm" />
                  <div className="min-w-0">
                    <div className="font-medium text-gray-900 dark:text-gray-100 truncate text-sm">{u.username}</div>
                    <div className="text-xs text-gray-400 dark:text-gray-500 truncate">{u.email}</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function PostCardSimple({ post }: { post: Post }) {
  return (
    <Link
      to={`/posts/${post.id}`}
      className="block bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
    >
      <div className="flex items-center gap-3 mb-3">
        {post.author && <Avatar username={post.author.username} avatarUrl={post.author.avatar_url} size="sm" />}
        <div className="min-w-0">
          <div className="font-medium text-gray-900 dark:text-gray-100 text-sm truncate">
            {post.author?.username}
          </div>
          <div className="text-xs text-gray-400 dark:text-gray-500">
            {new Date(post.created_at).toLocaleString()}
          </div>
        </div>
      </div>

      <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap line-clamp-4">
        {post.content}
      </p>

      {post.image_url && (
        <img
          src={post.image_url}
          alt="Post"
          className="mt-3 w-full max-h-96 rounded-xl object-cover border border-gray-200 dark:border-gray-700"
        />
      )}
    </Link>
  )
}