
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import MediaUpload from './MediaUpload'
import StoryUpload from './StoryUpload'
import ProfilePage from './ProfilePage'
import ExplorePage from './ExplorePage'
import VideoWatchPage from './VideoWatchPage'
import MusicUpload from './MusicUpload'
import SavedVideos from './SavedVideos'
import FollowingPage from './FollowingPage'

const closeButtonStyle = {
  background: 'transparent',
  color: 'white',
  border: 'none',
  fontSize: '18px',
  cursor: 'pointer'
}

const smallActionStyle = {
  background: 'transparent',
  border: 'none',
  color: '#20d9ff',
  padding: 0,
  fontSize: '12px',
  cursor: 'pointer'
}

function HomePage({ user, profile, onLogout }) {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activePage, setActivePage] = useState('Home')
  const [selectedVideo, setSelectedVideo] = useState(null)

  const [isMusicAdmin, setIsMusicAdmin] = useState(false)
  const [musicAdminLoading, setMusicAdminLoading] = useState(true)

  const [viewingProfileId, setViewingProfileId] = useState(null)
  const [profileSearch, setProfileSearch] = useState('')
  const [profileResults, setProfileResults] = useState([])
  const [profileSearchLoading, setProfileSearchLoading] = useState(false)

  const [showUpload, setShowUpload] = useState(false)

  const [stories, setStories] = useState([])
  const [storiesLoading, setStoriesLoading] = useState(false)
  const [showStoryUpload, setShowStoryUpload] = useState(false)
  const [activeStoryGroup, setActiveStoryGroup] = useState(null)
  const [activeStoryIndex, setActiveStoryIndex] = useState(0)

  const [muted, setMuted] = useState(true)

  const [likes, setLikes] = useState({})
  const [likedPosts, setLikedPosts] = useState([])
  const [likeBusy, setLikeBusy] = useState([])
  const [pausedPosts, setPausedPosts] = useState({})

  const [commentsByPost, setCommentsByPost] = useState({})
  const [openCommentsPost, setOpenCommentsPost] = useState(null)
  const [commentDrafts, setCommentDrafts] = useState({})
  const [commentBusy, setCommentBusy] = useState([])
  const [replyTargets, setReplyTargets] = useState({})

  const [savedPostIds, setSavedPostIds] = useState([])
  const [savedLoading, setSavedLoading] = useState(false)
  const [saveBusy, setSaveBusy] = useState([])

  const shortsRef = useRef(null)

  useEffect(() => {
    let cancelled = false

    async function checkMusicAdmin() {
      if (!user?.id) {
        setIsMusicAdmin(false)
        setMusicAdminLoading(false)
        return
      }

      setMusicAdminLoading(true)

      const { data, error } = await supabase
        .from('music_admins')
        .select('user_id')
        .eq('user_id', user.id)
        .maybeSingle()

      if (cancelled) return

      if (error) {
        console.error('Music admin check failed:', error.message)
        setIsMusicAdmin(false)
      } else {
        setIsMusicAdmin(!!data)
      }

      setMusicAdminLoading(false)
    }

    checkMusicAdmin()

    return () => {
      cancelled = true
    }
  }, [user?.id])

  async function loadSavedPostIds() {
    if (!user?.id) {
      setSavedPostIds([])
      return
    }

    setSavedLoading(true)

    const { data, error } = await supabase
      .from('saved_posts')
      .select('post_id')
      .eq('user_id', user.id)

    if (error) {
      console.error('Saved videos loading error:', error.message)
    } else {
      setSavedPostIds((data || []).map(item => item.post_id))
    }

    setSavedLoading(false)
  }

  async function toggleSave(postId) {
    if (!user?.id || saveBusy.includes(postId)) return

    setSaveBusy(previous => [...previous, postId])

    const alreadySaved = savedPostIds.includes(postId)

    if (alreadySaved) {
      const { error } = await supabase
        .from('saved_posts')
        .delete()
        .eq('user_id', user.id)
        .eq('post_id', postId)

      if (error) {
        alert(`Could not remove saved video: ${error.message}`)
      } else {
        setSavedPostIds(previous =>
          previous.filter(id => id !== postId)
        )
      }
    } else {
      const { error } = await supabase
        .from('saved_posts')
        .insert({
          user_id: user.id,
          post_id: postId
        })

      if (error) {
        alert(`Could not save video: ${error.message}`)
      } else {
        setSavedPostIds(previous => [...previous, postId])
      }
    }

    setSaveBusy(previous =>
      previous.filter(id => id !== postId)
    )
  }

  async function loadComments(postIds) {
    if (!postIds.length) {
      setCommentsByPost({})
      return
    }

    const { data, error } = await supabase
      .from('comments')
      .select(`
        id,
        user_id,
        post_id,
        parent_id,
        content,
        created_at,
        profiles (
          username,
          display_name
        )
      `)
      .in('post_id', postIds)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Comments loading error:', error.message)
      return
    }

    const grouped = {}

    postIds.forEach(id => {
      grouped[id] = []
    })

    ;(data || []).forEach(comment => {
      if (!grouped[comment.post_id]) {
        grouped[comment.post_id] = []
      }

      grouped[comment.post_id].push(comment)
    })

    setCommentsByPost(grouped)
  }

  async function loadStories() {
    setStoriesLoading(true)

    const { data, error } = await supabase
      .from('stories')
      .select(`
        id,
        user_id,
        media_type,
        media_url,
        caption,
        created_at,
        expires_at,
        profiles (
          username,
          display_name
        )
      `)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Stories loading error:', error.message)
      setStoriesLoading(false)
      return
    }

    setStories(data || [])
    setStoriesLoading(false)
  }

  const storyGroups = Object.values(
    stories.reduce((groups, story) => {
      if (!groups[story.user_id]) {
        groups[story.user_id] = {
          user_id: story.user_id,
          profile: story.profiles,
          items: []
        }
      }

      groups[story.user_id].items.push(story)
      return groups
    }, {})
  )

  function openStoryGroup(group) {
    setActiveStoryGroup(group)
    setActiveStoryIndex(0)
  }

  function closeStoryViewer() {
    setActiveStoryGroup(null)
    setActiveStoryIndex(0)
  }

  function moveStory(direction) {
    if (!activeStoryGroup) return

    const nextIndex = activeStoryIndex + direction

    if (nextIndex < 0) {
      setActiveStoryIndex(0)
      return
    }

    if (nextIndex >= activeStoryGroup.items.length) {
      closeStoryViewer()
      return
    }

    setActiveStoryIndex(nextIndex)
  }

  async function loadPosts() {
    setLoading(true)

    const { data, error } = await supabase
      .from('posts')
      .select(`
        id,
        user_id,
        post_type,
        caption,
        media_url,
        duration_seconds,
        allow_downloads,
        created_at,
        profiles (
          username,
          display_name
        )
      `)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Post loading error:', error.message)
      setLoading(false)
      return
    }

    const loadedPosts = data || []
    setPosts(loadedPosts)

    if (loadedPosts.length === 0) {
      setLikes({})
      setLikedPosts([])
      setCommentsByPost({})
      setLoading(false)
      return
    }

    const postIds = loadedPosts.map(post => post.id)

    const { data: likeData, error: likeError } = await supabase
      .from('likes')
      .select('id, post_id, user_id')
      .in('post_id', postIds)

    if (likeError) {
      console.error('Like loading error:', likeError.message)
    } else {
      const counts = {}

      ;(likeData || []).forEach(like => {
        counts[like.post_id] = (counts[like.post_id] || 0) + 1
      })

      setLikes(counts)

      setLikedPosts(
        likeData
          .filter(like => like.user_id === user.id)
          .map(like => like.post_id)
      )
    }

    await loadComments(postIds)
    setLoading(false)
  }

  useEffect(() => {
    if (user?.id) {
      loadPosts()
      loadStories()
      loadSavedPostIds()
    }
  }, [user?.id])

  async function searchProfiles() {
    const term = profileSearch.trim().replace(/^@/, '')

    if (!term) {
      setProfileResults([])
      return
    }

    setProfileSearchLoading(true)

    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
      .limit(20)

    if (error) {
      console.error('Profile search error:', error.message)
      alert(`Profile search failed: ${error.message}`)
      setProfileResults([])
    } else {
      setProfileResults(data || [])
    }

    setProfileSearchLoading(false)
  }

  function openProfile(profileId) {
    if (!profileId) return

    setViewingProfileId(profileId)
    setActivePage('Profile')
  }

  async function toggleLike(postId) {
    if (!user?.id || likeBusy.includes(postId)) return

    setLikeBusy(previous => [...previous, postId])

    const alreadyLiked = likedPosts.includes(postId)

    if (alreadyLiked) {
      const { error } = await supabase
        .from('likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id)

      if (error) {
        alert(error.message)
      } else {
        setLikedPosts(previous =>
          previous.filter(id => id !== postId)
        )

        setLikes(previous => ({
          ...previous,
          [postId]: Math.max((previous[postId] || 0) - 1, 0)
        }))
      }
    } else {
      const { error } = await supabase
        .from('likes')
        .insert({
          post_id: postId,
          user_id: user.id
        })

      if (error) {
        alert(error.message)
      } else {
        setLikedPosts(previous => [...previous, postId])

        setLikes(previous => ({
          ...previous,
          [postId]: (previous[postId] || 0) + 1
        }))
      }
    }

    setLikeBusy(previous =>
      previous.filter(id => id !== postId)
    )
  }

  function togglePlayback(postId) {
    const video = document.getElementById(`short-video-${postId}`)
    if (!video) return

    if (video.paused) {
      video.play().catch(() => {})

      setPausedPosts(previous => ({
        ...previous,
        [postId]: false
      }))
    } else {
      video.pause()

      setPausedPosts(previous => ({
        ...previous,
        [postId]: true
      }))
    }
  }

  async function publishComment(postId) {
    const content = (commentDrafts[postId] || '').trim()

    if (!content || commentBusy.includes(postId)) return

    setCommentBusy(previous => [...previous, postId])

    const replyTarget = replyTargets[postId]

    const { error } = await supabase
      .from('comments')
      .insert({
        user_id: user.id,
        post_id: postId,
        parent_id: replyTarget?.id || null,
        content
      })

    if (error) {
      alert(`Comment failed: ${error.message}`)
    } else {
      setCommentDrafts(previous => ({
        ...previous,
        [postId]: ''
      }))

      setReplyTargets(previous => ({
        ...previous,
        [postId]: null
      }))

      await loadComments(posts.map(post => post.id))
    }

    setCommentBusy(previous =>
      previous.filter(id => id !== postId)
    )
  }

  async function deleteComment(comment) {
    if (comment.user_id !== user.id) return

    const confirmed = window.confirm('Delete this comment?')
    if (!confirmed) return

    const { error } = await supabase
      .from('comments')
      .delete()
      .eq('id', comment.id)
      .eq('user_id', user.id)

    if (error) {
      alert(error.message)
      return
    }

    await loadComments(posts.map(post => post.id))
  }

  function renderComments(postId) {
    const comments = commentsByPost[postId] || []
    const replyTarget = replyTargets[postId]

    const parentComments = comments.filter(comment => !comment.parent_id)

    const getReplies = parentId =>
      comments.filter(comment => comment.parent_id === parentId)

    return (
      <div style={{
        background: '#0b1424',
        border: '1px solid #263b5c',
        borderRadius: '12px',
        padding: '15px',
        marginTop: '12px',
        color: 'white'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '15px'
        }}>
          <strong style={{ color: '#20d9ff' }}>
            Comments ({comments.length})
          </strong>

          <button
            onClick={() => setOpenCommentsPost(null)}
            style={closeButtonStyle}
          >
            ✕
          </button>
        </div>

        <div style={{
          maxHeight: '320px',
          overflowY: 'auto',
          marginBottom: '15px'
        }}>
          {comments.length === 0 ? (
            <p style={{ color: '#8da4bf', fontSize: '14px' }}>
              No comments yet. Be the first to comment!
            </p>
          ) : (
            parentComments.map(comment => (
              <div key={comment.id} style={{ marginBottom: '18px' }}>
                <div style={{
                  background: '#14243a',
                  padding: '12px',
                  borderRadius: '10px'
                }}>
                  <strong style={{ fontSize: '13px' }}>
                    {comment.profiles?.display_name || 'NEXORA user'}
                  </strong>

                  <span style={{
                    color: '#20d9ff',
                    fontSize: '12px',
                    marginLeft: '7px'
                  }}>
                    @{comment.profiles?.username || 'user'}
                  </span>

                  <p style={{
                    margin: '8px 0',
                    color: '#e0e8f2',
                    lineHeight: 1.5,
                    overflowWrap: 'anywhere'
                  }}>
                    {comment.content}
                  </p>

                  <div style={{
                    display: 'flex',
                    gap: '15px',
                    flexWrap: 'wrap'
                  }}>
                    <button
                      onClick={() => setReplyTargets(previous => ({
                        ...previous,
                        [postId]: comment
                      }))}
                      style={smallActionStyle}
                    >
                      Reply
                    </button>

                    {comment.user_id === user.id && (
                      <button
                        onClick={() => deleteComment(comment)}
                        style={{
                          ...smallActionStyle,
                          color: '#ff7185'
                        }}
                      >
                        Delete
                      </button>
                    )}

                    <small style={{ color: '#7189a4' }}>
                      {new Date(comment.created_at).toLocaleString()}
                    </small>
                  </div>
                </div>

                {getReplies(comment.id).map(reply => (
                  <div
                    key={reply.id}
                    style={{
                      marginLeft: '22px',
                      marginTop: '8px',
                      padding: '10px',
                      background: '#101d31',
                      borderLeft: '2px solid #087dff',
                      borderRadius: '7px'
                    }}
                  >
                    <strong style={{ fontSize: '12px' }}>
                      {reply.profiles?.display_name || 'NEXORA user'}
                    </strong>

                    <span style={{
                      color: '#20d9ff',
                      fontSize: '11px',
                      marginLeft: '6px'
                    }}>
                      @{reply.profiles?.username || 'user'}
                    </span>

                    <p style={{
                      margin: '7px 0',
                      fontSize: '13px',
                      overflowWrap: 'anywhere'
                    }}>
                      {reply.content}
                    </p>

                    {reply.user_id === user.id && (
                      <button
                        onClick={() => deleteComment(reply)}
                        style={{
                          ...smallActionStyle,
                          color: '#ff7185'
                        }}
                      >
                        Delete reply
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        {replyTarget && (
          <div style={{
            color: '#20d9ff',
            fontSize: '13px',
            marginBottom: '8px'
          }}>
            Replying to @{replyTarget.profiles?.username || 'user'}

            <button
              onClick={() => setReplyTargets(previous => ({
                ...previous,
                [postId]: null
              }))}
              style={{
                ...smallActionStyle,
                marginLeft: '10px'
              }}
            >
              Cancel
            </button>
          </div>
        )}

        <textarea
          value={commentDrafts[postId] || ''}
          onChange={event => setCommentDrafts(previous => ({
            ...previous,
            [postId]: event.target.value
          }))}
          placeholder="Write a comment..."
          maxLength={2000}
          rows={2}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '12px',
            borderRadius: '8px',
            border: '1px solid #294568',
            background: '#071426',
            color: 'white',
            resize: 'vertical'
          }}
        />

        <button
          onClick={() => publishComment(postId)}
          disabled={
            commentBusy.includes(postId) ||
            !(commentDrafts[postId] || '').trim()
          }
          style={{
            marginTop: '9px',
            padding: '10px 18px',
            background: '#087dff',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 'bold',
            opacity: commentBusy.includes(postId) ? 0.6 : 1
          }}
        >
          {commentBusy.includes(postId)
            ? 'Posting...'
            : replyTarget
              ? 'Post Reply'
              : 'Post Comment'}
        </button>
      </div>
    )
  }

  const searchedPosts = posts.filter(post =>
    `${post.caption || ''} ${post.profiles?.username || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  const videos = searchedPosts.filter(
    post => post.post_type === 'video'
  )

  const shorts = searchedPosts.filter(
    post => post.post_type === 'short'
  )

  const visiblePosts = activePage === 'Videos'
    ? videos
    : searchedPosts

  const navItems = [
    { name: 'Home', icon: '⌂' },
    { name: 'Videos', icon: '▶' },
    { name: 'Shorts', icon: '▣' },
    { name: 'Stories', icon: '◉' },
    { name: 'Explore', icon: '◎' },
    { name: 'Following', icon: '♧' },
    { name: 'Saved', icon: '▤' },
    { name: 'Profile', icon: '◉' },
    ...(isMusicAdmin
      ? [{ name: 'NEXORA MUSIC', icon: '♫' }]
      : [])
  ]

  useEffect(() => {
    if (activePage !== 'Shorts') return

    const feed = shortsRef.current
    if (!feed) return

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target.querySelector('video')
        if (!video) return

        if (entry.isIntersecting) {
          video.muted = muted
          video.play().catch(() => {})
        } else {
          video.pause()
        }
      })
    }, {
      root: feed,
      threshold: 0.65
    })

    feed.querySelectorAll('.nex-short-card').forEach(card => {
      observer.observe(card)
    })

    return () => observer.disconnect()
  }, [activePage, posts, muted, loading])

  const styles = {
    page: {
      minHeight: '100vh',
      background: '#060b16',
      color: '#fff',
      fontFamily: 'Arial, sans-serif'
    },
    header: {
      minHeight: '72px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '12px 25px',
      borderBottom: '1px solid #17243a',
      position: 'sticky',
      top: 0,
      background: '#080f1e',
      zIndex: 10,
      gap: '20px',
      flexWrap: 'wrap'
    },
    brand: {
      color: '#00d9ff',
      fontSize: '24px',
      fontWeight: '900',
      letterSpacing: '2px'
    },
    search: {
      width: 'min(430px, 45vw)',
      padding: '13px 18px',
      borderRadius: '30px',
      border: '1px solid #203650',
      background: '#101c30',
      color: 'white'
    },
    layout: {
      display: 'grid',
      gridTemplateColumns: '210px minmax(0, 1fr)',
      maxWidth: '1500px',
      margin: 'auto'
    },
    sidebar: {
      padding: '25px 15px',
      borderRight: '1px solid #17243a',
      minHeight: 'calc(100vh - 72px)'
    },
    navButton: {
      width: '100%',
      padding: '14px',
      marginBottom: '8px',
      background: 'transparent',
      border: 'none',
      color: '#a9bdd2',
      textAlign: 'left',
      borderRadius: '9px',
      fontSize: '15px',
      cursor: 'pointer'
    },
    main: {
      padding: '28px',
      minWidth: 0
    },
    uploadButton: {
      background: 'linear-gradient(90deg, #0879ff, #00d9ff)',
      color: '#00111f',
      border: 'none',
      borderRadius: '9px',
      padding: '13px 20px',
      fontWeight: 'bold',
      cursor: 'pointer'
    },
    grid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
      gap: '22px',
      marginTop: '25px'
    },
    card: {
      background: '#101a2b',
      border: '1px solid #1b304a',
      borderRadius: '13px',
      overflow: 'hidden'
    },
    media: {
      width: '100%',
      aspectRatio: '16 / 9',
      objectFit: 'cover',
      display: 'block',
      background: '#000'
    },
    storyStrip: {
      display: 'flex',
      gap: '18px',
      overflowX: 'auto',
      padding: '18px 2px',
      marginTop: '8px'
    },
    storyGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(115px, 1fr))',
      gap: '18px',
      marginTop: '20px'
    },
    storyCard: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '8px',
      minWidth: '90px',
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
      padding: '5px'
    },
    storyRing: {
      width: '76px',
      height: '76px',
      padding: '3px',
      borderRadius: '50%',
      border: '2px solid #20d9ff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      boxSizing: 'border-box'
    },
    storyAvatar: {
      width: '100%',
      height: '100%',
      borderRadius: '50%',
      objectFit: 'cover'
    },
    storyVideoAvatar: {
      width: '100%',
      height: '100%',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#14243a',
      color: '#20d9ff',
      fontSize: '25px'
    },
    createStoryCircle: {
      width: '100%',
      height: '100%',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#10243b',
      color: '#20d9ff',
      fontSize: '34px'
    },
    storyViewerBackdrop: {
      position: 'fixed',
      inset: 0,
      zIndex: 300,
      background: '#000e',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '16px',
      boxSizing: 'border-box'
    },
    storyViewer: {
      width: 'min(440px, 100%)',
      height: 'min(780px, 92dvh)',
      background: '#081321',
      border: '1px solid #294568',
      borderRadius: '16px',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative'
    },
    storyViewerHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '14px 16px',
      color: 'white',
      background: '#101b30'
    },
    storyViewerMedia: {
      width: '100%',
      flex: 1,
      minHeight: 0,
      objectFit: 'contain',
      background: '#000'
    },
    storyViewerCaption: {
      color: 'white',
      padding: '10px 16px',
      margin: 0,
      background: '#101b30'
    },
    storyViewerControls: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '12px 16px',
      background: '#101b30'
    },
    storyControlButton: {
      border: '1px solid #294568',
      background: '#14243a',
      color: 'white',
      borderRadius: '8px',
      padding: '9px 14px',
      cursor: 'pointer'
    }
  }

  if (selectedVideo) {
    return (
      <VideoWatchPage
        post={selectedVideo}
        user={user}
        onBack={() => setSelectedVideo(null)}
        onOpenProfile={profileId => {
          setSelectedVideo(null)
          openProfile(profileId)
        }}
      />
    )
  }

  if (activePage === 'Shorts') {
    return (
      <div
        ref={shortsRef}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100dvh',
          background: '#000',
          color: '#fff',
          overflowY: 'scroll',
          overflowX: 'hidden',
          scrollSnapType: 'y mandatory',
          scrollBehavior: 'smooth',
          overscrollBehaviorY: 'contain',
          scrollbarWidth: 'none',
          zIndex: 100
        }}
      >
        <button
          onClick={() => {
            setActivePage('Home')
            setOpenCommentsPost(null)
          }}
          style={{
            position: 'fixed',
            top: '20px',
            left: '20px',
            zIndex: 130,
            background: '#101c30dd',
            color: 'white',
            border: '1px solid #ffffff55',
            borderRadius: '25px',
            padding: '12px 18px',
            cursor: 'pointer'
          }}
        >
          ← Back
        </button>

        <div style={{
          position: 'fixed',
          top: '25px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 110,
          color: '#00d9ff',
          fontWeight: 'bold',
          letterSpacing: '3px'
        }}>
          NEXORA SHORTS
        </div>

        {loading ? (
          <p style={{ padding: '100px 20px' }}>Loading Shorts...</p>
        ) : shorts.length === 0 ? (
          <div style={{
            height: '100dvh',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            flexDirection: 'column'
          }}>
            <h1>NEXORA SHORTS</h1>
            <p>No Shorts published yet.</p>
          </div>
        ) : (
          shorts.map(post => (
            <article
              className="nex-short-card"
              key={post.id}
              style={{
                width: '100%',
                height: '100dvh',
                minHeight: '100dvh',
                position: 'relative',
                background: '#000',
                scrollSnapAlign: 'start',
                scrollSnapStop: 'always',
                overflow: 'hidden',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center'
              }}
            >
              <video
                id={`short-video-${post.id}`}
                src={post.media_url}
                muted={muted}
                loop
                playsInline
                preload="metadata"
                onClick={() => togglePlayback(post.id)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  objectPosition: 'center',
                  background: '#000',
                  cursor: 'pointer'
                }}
              />

              {pausedPosts[post.id] && (
                <div style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  pointerEvents: 'none',
                  fontSize: '55px',
                  color: '#ffffffcc'
                }}>
                  ▶
                </div>
              )}

              <div style={{
                position: 'absolute',
                right: '22px',
                bottom: '150px',
                display: 'flex',
                flexDirection: 'column',
                gap: '22px',
                alignItems: 'center'
              }}>
                <button
                  onClick={() => toggleLike(post.id)}
                  disabled={likeBusy.includes(post.id)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: likedPosts.includes(post.id) ? '#ff3155' : 'white',
                    fontSize: '32px',
                    cursor: 'pointer'
                  }}
                >
                  {likedPosts.includes(post.id) ? '♥' : '♡'}
                  <small style={{
                    display: 'block',
                    fontSize: '12px',
                    color: 'white'
                  }}>
                    {likes[post.id] || 0}
                  </small>
                </button>

                <button
                  onClick={() => setOpenCommentsPost(
                    openCommentsPost === post.id ? null : post.id
                  )}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'white',
                    fontSize: '28px',
                    cursor: 'pointer'
                  }}
                >
                  ◯
                  <small style={{
                    display: 'block',
                    fontSize: '12px',
                    color: 'white'
                  }}>
                    {(commentsByPost[post.id] || []).length}
                  </small>
                </button>

                <button
                  onClick={() => toggleSave(post.id)}
                  disabled={saveBusy.includes(post.id)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: savedPostIds.includes(post.id) ? '#20d9ff' : 'white',
                    fontSize: '25px',
                    cursor: 'pointer',
                    opacity: saveBusy.includes(post.id) ? 0.5 : 1
                  }}
                >
                  {savedPostIds.includes(post.id) ? '▣' : '▤'}
                  <small style={{
                    display: 'block',
                    fontSize: '11px',
                    color: 'white'
                  }}>
                    {savedPostIds.includes(post.id) ? 'Saved' : 'Save'}
                  </small>
                </button>

                <button
                  onClick={() => setMuted(previous => !previous)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'white',
                    fontSize: '27px',
                    cursor: 'pointer'
                  }}
                >
                  {muted ? '🔇' : '🔊'}
                  <small style={{
                    display: 'block',
                    fontSize: '11px'
                  }}>
                    {muted ? 'Sound off' : 'Sound on'}
                  </small>
                </button>
              </div>

              <div style={{
                position: 'absolute',
                bottom: '35px',
                left: '22px',
                right: '90px',
                textShadow: '0 2px 8px #000'
              }}>
                <strong>
                  @{post.profiles?.username || 'creator'}
                </strong>

                <p>{post.caption}</p>

                <small style={{ color: '#00d9ff' }}>
                  NEXORA SHORTS
                </small>
              </div>

              {openCommentsPost === post.id && (
                <div style={{
                  position: 'fixed',
                  zIndex: 125,
                  right: '12px',
                  top: '75px',
                  bottom: '20px',
                  width: 'min(390px, calc(100vw - 24px))',
                  overflowY: 'auto',
                  background: '#101b30',
                  border: '1px solid #294568',
                  borderRadius: '14px',
                  padding: '12px',
                  boxSizing: 'border-box',
                  boxShadow: '0 10px 40px #000b'
                }}>
                  {renderComments(post.id)}
                </div>
              )}
            </article>
          ))
        )}
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.brand}>NEXORA</div>

        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search NEXORA..."
          style={styles.search}
        />

        <button
          style={styles.uploadButton}
          onClick={() => setShowUpload(previous => !previous)}
        >
          + Create
        </button>
      </header>

      <div style={styles.layout}>
        <aside style={styles.sidebar}>
          <p style={{ color: '#7189a4', fontSize: '12px' }}>
            MENU
          </p>

          {navItems.map(item => (
            <button
              key={item.name}
              style={{
                ...styles.navButton,
                background: activePage === item.name
                  ? '#122b45'
                  : 'transparent',
                color: activePage === item.name
                  ? '#20d9ff'
                  : '#a9bdd2'
              }}
              onClick={() => {
                setActivePage(item.name)

                if (item.name === 'Profile') {
                  setViewingProfileId(user.id)
                }
              }}
            >
              <span style={{ marginRight: '12px' }}>
                {item.icon}
              </span>

              {item.name}
            </button>
          ))}

          <hr style={{
            borderColor: '#17243a',
            margin: '25px 0'
          }} />

          <p style={{ color: '#829bb5', fontSize: '12px' }}>
            Signed in as @{profile?.username}
          </p>

          <button
            style={styles.navButton}
            onClick={onLogout}
          >
            ⇥ Log out
          </button>
        </aside>

        <main style={styles.main}>
          {activeStoryGroup && activeStoryGroup.items[activeStoryIndex] && (
            <div style={styles.storyViewerBackdrop}>
              <div style={styles.storyViewer}>
                <div style={styles.storyViewerHeader}>
                  <strong>
                    @{activeStoryGroup.profile?.username || 'NEXORA user'}
                  </strong>

                  <button
                    onClick={closeStoryViewer}
                    style={closeButtonStyle}
                  >
                    ✕
                  </button>
                </div>

                {activeStoryGroup.items[activeStoryIndex].media_type === 'image' ? (
                  <img
                    src={activeStoryGroup.items[activeStoryIndex].media_url}
                    alt="Story"
                    style={styles.storyViewerMedia}
                  />
                ) : (
                  <video
                    key={activeStoryGroup.items[activeStoryIndex].id}
                    src={activeStoryGroup.items[activeStoryIndex].media_url}
                    controls
                    autoPlay
                    playsInline
                    style={styles.storyViewerMedia}
                  />
                )}

                {activeStoryGroup.items[activeStoryIndex].caption && (
                  <p style={styles.storyViewerCaption}>
                    {activeStoryGroup.items[activeStoryIndex].caption}
                  </p>
                )}

                <div style={styles.storyViewerControls}>
                  <button
                    onClick={() => moveStory(-1)}
                    style={styles.storyControlButton}
                  >
                    Previous
                  </button>

                  <span style={{
                    color: '#a9bdd2',
                    fontSize: '12px'
                  }}>
                    {activeStoryIndex + 1} / {activeStoryGroup.items.length}
                  </span>

                  <button
                    onClick={() => moveStory(1)}
                    style={styles.storyControlButton}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          <h1 style={{ fontSize: '28px' }}>
            {activePage === 'Home'
              ? 'Your world, your feed.'
              : activePage}
          </h1>

          <p style={{ color: '#829bb5' }}>
            Discover videos, creators and new experiences.
          </p>

          {activePage === 'Home' && (
            <section style={{ marginTop: '25px' }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px'
              }}>
                <h2 style={{ fontSize: '19px', margin: 0 }}>
                  Stories
                </h2>

                <button
                  onClick={() => setActivePage('Stories')}
                  style={{
                    ...smallActionStyle,
                    fontSize: '13px'
                  }}
                >
                  See all
                </button>
              </div>

              <div style={styles.storyStrip}>
                <button
                  onClick={() => {
                    setActivePage('Stories')
                    setShowStoryUpload(true)
                  }}
                  style={styles.storyCard}
                >
                  <div style={{
                    ...styles.storyRing,
                    border: '2px dashed #20d9ff'
                  }}>
                    <div style={styles.createStoryCircle}>
                      +
                    </div>
                  </div>

                  <strong style={{
                    color: 'white',
                    fontSize: '13px'
                  }}>
                    Your Story
                  </strong>
                </button>

                {storyGroups.map(group => {
                  const latestStory =
                    group.items[group.items.length - 1]

                  return (
                    <button
                      key={group.user_id}
                      onClick={() => openStoryGroup(group)}
                      style={styles.storyCard}
                    >
                      <div style={styles.storyRing}>
                        {latestStory.media_type === 'image' ? (
                          <img
                            src={latestStory.media_url}
                            alt=""
                            style={styles.storyAvatar}
                          />
                        ) : (
                          <div style={styles.storyVideoAvatar}>
                            ▶
                          </div>
                        )}
                      </div>

                      <strong style={{
                        color: 'white',
                        fontSize: '13px'
                      }}>
                        {group.profile?.username || 'NEXORA user'}
                      </strong>
                    </button>
                  )
                })}
              </div>

              {storiesLoading && (
                <small style={{ color: '#829bb5' }}>
                  Loading stories...
                </small>
              )}
            </section>
          )}

          {showUpload && (
            <section style={{
              background: '#101a2b',
              border: '1px solid #1b304a',
              padding: '20px',
              borderRadius: '12px',
              marginTop: '25px'
            }}>
              <MediaUpload
                user={user}
                onPostCreated={async () => {
                  await loadPosts()
                  setShowUpload(false)
                }}
              />
            </section>
          )}

          {activePage === 'NEXORA MUSIC' ? (
            <section style={{ marginTop: '25px' }}>
              {musicAdminLoading ? (
                <p style={{ color: '#829bb5' }}>
                  Checking administrator permissions...
                </p>
              ) : isMusicAdmin ? (
                <>
                  <h2 style={{ color: '#20d9ff' }}>
                    NEXORA MUSIC ADMINISTRATION
                  </h2>

                  <p style={{ color: '#829bb5' }}>
                    Upload and manage music tracks available to NEXORA creators.
                  </p>

                  <MusicUpload />
                </>
              ) : (
                <p style={{ color: '#ff7185' }}>
                  You are not authorized to manage NEXORA MUSIC.
                </p>
              )}
            </section>
          ) : activePage === 'Explore' ? (
            <ExplorePage
              user={user}
              profile={profile}
              onOpenProfile={openProfile}
            />
          ) : activePage === 'Stories' ? (
            <section style={{ marginTop: '25px' }}>
              <div style={{
                display: 'flex',
                gap: '12px',
                alignItems: 'center',
                flexWrap: 'wrap'
              }}>
                <button
                  style={styles.uploadButton}
                  onClick={() => setShowStoryUpload(previous => !previous)}
                >
                  + Create Story
                </button>

                <button
                  style={{
                    ...styles.navButton,
                    width: 'auto',
                    border: '1px solid #294568'
                  }}
                  onClick={loadStories}
                >
                  Refresh Stories
                </button>
              </div>

              {showStoryUpload && (
                <section style={{
                  marginTop: '20px',
                  background: '#101a2b',
                  border: '1px solid #1b304a',
                  padding: '20px',
                  borderRadius: '12px'
                }}>
                  <StoryUpload
                    user={user}
                    onStoryCreated={async () => {
                      await loadStories()
                      setShowStoryUpload(false)
                    }}
                  />
                </section>
              )}

              <h2 style={{ marginTop: '30px' }}>
                Active Stories
              </h2>

              {storiesLoading ? (
                <p>Loading stories...</p>
              ) : storyGroups.length === 0 ? (
                <p style={{ color: '#829bb5' }}>
                  No active stories yet. Be the first to share one!
                </p>
              ) : (
                <div style={styles.storyGrid}>
                  {storyGroups.map(group => {
                    const latestStory =
                      group.items[group.items.length - 1]

                    return (
                      <button
                        key={group.user_id}
                        onClick={() => openStoryGroup(group)}
                        style={styles.storyCard}
                      >
                        <div style={styles.storyRing}>
                          {latestStory.media_type === 'image' ? (
                            <img
                              src={latestStory.media_url}
                              alt=""
                              style={styles.storyAvatar}
                            />
                          ) : (
                            <div style={styles.storyVideoAvatar}>
                              ▶
                            </div>
                          )}
                        </div>

                        <strong style={{
                          color: 'white',
                          fontSize: '13px'
                        }}>
                          {group.profile?.display_name ||
                            group.profile?.username ||
                            'NEXORA user'}
                        </strong>

                        <small style={{ color: '#8ea7c2' }}>
                          {group.items.length}{' '}
                          {group.items.length === 1 ? 'story' : 'stories'}
                        </small>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          ) : activePage === 'Profile' ? (
            <section style={{ marginTop: '25px' }}>
              <h2>Find people on NEXORA</h2>

              <div style={{
                display: 'flex',
                gap: '10px',
                flexWrap: 'wrap',
                marginBottom: '22px'
              }}>
                <input
                  value={profileSearch}
                  onChange={event => setProfileSearch(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') searchProfiles()
                  }}
                  placeholder="Search by username or display name..."
                  style={{
                    ...styles.search,
                    width: 'min(420px, 100%)'
                  }}
                />

                <button
                  style={styles.uploadButton}
                  onClick={searchProfiles}
                  disabled={profileSearchLoading}
                >
                  {profileSearchLoading
                    ? 'Searching...'
                    : 'Search people'}
                </button>
              </div>

              {profileResults.length > 0 && (
                <div style={{
                  display: 'grid',
                  gap: '10px',
                  marginBottom: '25px'
                }}>
                  {profileResults.map(result => (
                    <button
                      key={result.id}
                      onClick={() => openProfile(result.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        textAlign: 'left',
                        padding: '12px',
                        borderRadius: '10px',
                        border: '1px solid #294568',
                        background: '#101a2b',
                        color: 'white',
                        cursor: 'pointer'
                      }}
                    >
                      {result.avatar_url ? (
                        <img
                          src={result.avatar_url}
                          alt=""
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '50%',
                            objectFit: 'cover'
                          }}
                        />
                      ) : (
                        <span style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          background: '#123653',
                          color: '#20d9ff',
                          fontWeight: 'bold'
                        }}>
                          {(result.display_name || result.username || '?')
                            .charAt(0)
                            .toUpperCase()}
                        </span>
                      )}

                      <span>
                        <strong>
                          {result.display_name || result.username}
                        </strong>

                        <small style={{
                          display: 'block',
                          color: '#20d9ff'
                        }}>
                          @{result.username}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {profileSearch.trim() &&
                !profileSearchLoading &&
                profileResults.length === 0 && (
                  <p style={{ color: '#829bb5' }}>
                    No matching profiles found yet.
                  </p>
                )}

              <ProfilePage
                user={user}
                profile={profile}
                profileUserId={viewingProfileId || user.id}
                onBack={() => {
                  setViewingProfileId(user.id)
                }}
              />
            </section>
          ) : activePage === 'Saved' ? (
            <section style={{ marginTop: '25px' }}>
              <h2 style={{ color: '#20d9ff' }}>
                Your Saved Videos
              </h2>

              <p style={{ color: '#829bb5' }}>
                Videos and Shorts you save will appear here.
              </p>

              {savedLoading ? (
                <p style={{ color: '#829bb5' }}>
                  Loading your saved videos...
                </p>
              ) : (
                <SavedVideos
                  user={user}
                  onWatchVideo={post => {
                    if (post.post_type === 'video') {
                      setSelectedVideo(post)
                    }
                  }}
                  onSavedChange={loadSavedPostIds}
                />
              )}
            </section>
          ) : activePage === 'Following' ? (
            <FollowingPage
              user={user}
              onOpenProfile={openProfile}
            />
          ) : (
            <>
              <h2 style={{
                marginTop: '35px',
                fontSize: '20px'
              }}>
                {activePage === 'Videos'
                  ? 'Latest videos'
                  : 'Latest posts'}
              </h2>

              {loading ? (
                <p>Loading posts...</p>
              ) : visiblePosts.length === 0 ? (
                <p style={{ color: '#829bb5' }}>
                  No posts yet. Be the first to publish something!
                </p>
              ) : (
                <div style={styles.grid}>
                  {visiblePosts.map(post => (
                    <article key={post.id} style={styles.card}>
                      {post.post_type === 'image' ? (
                        <img
                          src={post.media_url}
                          alt={post.caption || 'NEXORA post'}
                          style={styles.media}
                        />
                      ) : ['video', 'short'].includes(post.post_type) ? (
                        <>
                          <video
                            src={post.media_url}
                            controls
                            playsInline
                            style={styles.media}
                          />

                          {post.post_type === 'video' && (
                            <button
                              onClick={() => setSelectedVideo(post)}
                              style={{
                                width: '100%',
                                padding: '12px',
                                background: '#087dff',
                                color: 'white',
                                border: 'none',
                                cursor: 'pointer',
                                fontWeight: 'bold'
                              }}
                            >
                              ▶ Watch Video
                            </button>
                          )}
                        </>
                      ) : null}

                      <div style={{ padding: '15px' }}>
                        <button
                          onClick={() => openProfile(post.user_id)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            color: 'white',
                            fontWeight: 'bold',
                            cursor: 'pointer'
                          }}
                        >
                          {post.profiles?.display_name || 'NEXORA user'}
                        </button>

                        <button
                          onClick={() => openProfile(post.user_id)}
                          style={{
                            display: 'block',
                            background: 'transparent',
                            border: 'none',
                            padding: '4px 0',
                            color: '#00d9ff',
                            fontSize: '13px',
                            cursor: 'pointer'
                          }}
                        >
                          @{post.profiles?.username || 'user'}
                        </button>

                        <p style={{
                          color: '#d1dce9',
                          lineHeight: 1.5
                        }}>
                          {post.caption}
                        </p>

                        <div style={{
                          display: 'flex',
                          gap: '18px',
                          alignItems: 'center',
                          flexWrap: 'wrap'
                        }}>
                          <button
                            onClick={() => toggleLike(post.id)}
                            disabled={likeBusy.includes(post.id)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: likedPosts.includes(post.id)
                                ? '#ff3155'
                                : '#fff',
                              cursor: 'pointer',
                              fontSize: '16px',
                              padding: '8px 0'
                            }}
                          >
                            {likedPosts.includes(post.id) ? '♥' : '♡'}
                            {' '}{likes[post.id] || 0} Likes
                          </button>

                          <button
                            onClick={() => setOpenCommentsPost(
                              openCommentsPost === post.id
                                ? null
                                : post.id
                            )}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#20d9ff',
                              cursor: 'pointer',
                              fontSize: '15px',
                              padding: '8px 0'
                            }}
                          >
                            ◯ {(commentsByPost[post.id] || []).length} Comments
                          </button>

                          {['video', 'short'].includes(post.post_type) && (
                            <button
                              onClick={() => toggleSave(post.id)}
                              disabled={saveBusy.includes(post.id)}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: savedPostIds.includes(post.id)
                                  ? '#20d9ff'
                                  : '#fff',
                                cursor: 'pointer',
                                fontSize: '15px',
                                padding: '8px 0',
                                opacity: saveBusy.includes(post.id) ? 0.5 : 1
                              }}
                            >
                              {savedPostIds.includes(post.id)
                                ? '▣ Saved'
                                : '▤ Save'}
                            </button>
                          )}
                        </div>

                        {openCommentsPost === post.id &&
                          renderComments(post.id)}

                        <small style={{ color: '#7189a4' }}>
                          {new Date(post.created_at).toLocaleString()}
                        </small>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}

export default HomePage
