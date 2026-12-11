
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function ProfilePage({ user, profile, profileUserId, onBack }) {
  const [creator, setCreator] = useState(null)
  const [posts, setPosts] = useState([])
  const [stats, setStats] = useState({
    subscribers: 0,
    views: 0,
    likes: 0,
    comments: 0
  })
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  const isOwnProfile = user?.id === profileUserId

  useEffect(() => {
    if (profileUserId) loadProfile()
  }, [profileUserId])

  async function loadProfile() {
    setLoading(true)
    setError('')

    const { data: creatorData, error: creatorError } = await supabase
      .from('profiles')
      .select('id, username, display_name, bio, avatar_url')
      .eq('id', profileUserId)
      .single()

    if (creatorError) {
      setError(creatorError.message)
      setLoading(false)
      return
    }

    setCreator(creatorData)

    const { data: postData, error: postError } = await supabase
      .from('posts')
      .select('id, user_id, post_type, caption, media_url, created_at')
      .eq('user_id', profileUserId)
      .order('created_at', { ascending: false })

    if (postError) {
      setError(postError.message)
      setLoading(false)
      return
    }

    const creatorPosts = postData || []
    setPosts(creatorPosts)

    const [
      subscribersResult,
      viewsResult,
      likesResult,
      commentsResult,
      subscriptionResult
    ] = await Promise.all([
      supabase
        .from('subscriptions')
        .select('*', { count: 'exact', head: true })
        .eq('creator_id', profileUserId),

      supabase.rpc('get_profile_view_count', {
        profile_user_id: profileUserId
      }),

      supabase
        .from('likes')
        .select('post_id', { count: 'exact', head: true })
        .in('post_id', creatorPosts.map(post => post.id).length
          ? creatorPosts.map(post => post.id)
          : ['00000000-0000-0000-0000-000000000000']),

      supabase
        .from('comments')
        .select('id', { count: 'exact', head: true })
        .in('post_id', creatorPosts.map(post => post.id).length
          ? creatorPosts.map(post => post.id)
          : ['00000000-0000-0000-0000-000000000000']),

      user && !isOwnProfile
        ? supabase
            .from('subscriptions')
            .select('id')
            .eq('subscriber_id', user.id)
            .eq('creator_id', profileUserId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null })
    ])

    setStats({
      subscribers: subscribersResult.count || 0,
      views: viewsResult.data || 0,
      likes: likesResult.count || 0,
      comments: commentsResult.count || 0
    })

    setIsSubscribed(Boolean(subscriptionResult.data))
    setLoading(false)
  }

  async function toggleSubscription() {
    if (!user) {
      setError('Please log in to subscribe.')
      return
    }

    if (isOwnProfile || working) return

    setWorking(true)
    setError('')

    if (isSubscribed) {
      const { error: deleteError } = await supabase
        .from('subscriptions')
        .delete()
        .eq('subscriber_id', user.id)
        .eq('creator_id', profileUserId)

      if (deleteError) {
        setError(deleteError.message)
      } else {
        setIsSubscribed(false)
        setStats(current => ({
          ...current,
          subscribers: Math.max(0, current.subscribers - 1)
        }))
      }
    } else {
      const { error: insertError } = await supabase
        .from('subscriptions')
        .insert({
          subscriber_id: user.id,
          creator_id: profileUserId
        })

      if (insertError) {
        setError(insertError.message)
      } else {
        setIsSubscribed(true)
        setStats(current => ({
          ...current,
          subscribers: current.subscribers + 1
        }))
      }
    }

    setWorking(false)
  }

  if (loading) {
    return <div className="profile-loading">Loading profile...</div>
  }

  if (!creator) {
    return <div className="profile-error">{error || 'Profile not found.'}</div>
  }

  return (
    <main className="profile-page">
      <button className="profile-back" onClick={onBack}>
        ← Back
      </button>

      <section className="profile-header">
        <div className="profile-avatar">
          {creator.avatar_url ? (
            <img src={creator.avatar_url} alt="Profile" />
          ) : (
            (creator.display_name || creator.username || '?')
              .charAt(0).toUpperCase()
          )}
        </div>

        <div className="profile-information">
          <h1>{creator.display_name || creator.username}</h1>
          <p className="profile-username">@{creator.username}</p>
          <p className="profile-bio">
            {creator.bio || 'No bio yet.'}
          </p>

          {!isOwnProfile && (
            <button
              className={`subscribe-button ${isSubscribed ? 'subscribed' : ''}`}
              onClick={toggleSubscription}
              disabled={working}
            >
              {working
                ? 'Please wait...'
                : isSubscribed
                  ? 'Subscribed'
                  : 'Subscribe'}
            </button>
          )}

          {isOwnProfile && (
            <span className="own-profile-label">Your profile</span>
          )}
        </div>
      </section>

      <section className="profile-stats">
        <div>
          <strong>{stats.subscribers}</strong>
          <span>Subscribers</span>
        </div>
        <div>
          <strong>{stats.views}</strong>
          <span>Views</span>
        </div>
        <div>
          <strong>{stats.likes}</strong>
          <span>Likes</span>
        </div>
        <div>
          <strong>{stats.comments}</strong>
          <span>Comments</span>
        </div>
      </section>

      {error && <p className="profile-error">{error}</p>}

      <section className="profile-content">
        <h2>Posts and videos</h2>

        {posts.length === 0 ? (
          <p className="profile-empty">This creator has not uploaded anything yet.</p>
        ) : (
          <div className="profile-post-grid">
            {posts.map(post => (
              <article className="profile-post" key={post.id}>
                {post.media_url && (
                  post.post_type === 'image' ? (
                    <img src={post.media_url} alt={post.caption || 'Post'} />
                  ) : (
                    <video
                      src={post.media_url}
                      controls
                      playsInline
                    />
                  )
                )}

                <p>{post.caption}</p>
                <small>{post.post_type}</small>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

export default ProfilePage
