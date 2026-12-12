import { useState } from 'react'
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native'
import { playingUrl } from '@cedo/contract'
import { Icon } from '../art/icon.tsx'
import { NavButton } from '../controls/nav-button.tsx'
import { Stack } from '../layout/stack.tsx'
import { Thumbnail } from '../art/thumbnail.tsx'
import { Text } from '../text.tsx'
import { CONTROL_HEIGHT, color, radius, space, stroke } from '../tokens.ts'

/**
 * An exercise's video, played where it is shown (#27): its thumbnail with a play mark, and — tapped
 * — the provider's own player in its place. The player is not loaded until then, only the picture.
 * Off the web, or for a link no player can show, Watch the video opens it instead.
 */
export function VideoPlayer({
  embedUrl,
  thumbnail,
  url,
  label,
  look = 'picture',
  testID,
}: {
  readonly embedUrl: string | null
  /** Absolute: a path the API answered resolved first (`apiUrl`). */
  readonly thumbnail: string | null
  readonly url: string
  readonly label: string
  /**
   * `picture`: its thumbnail, a play mark on it. `button`: no picture fetched — Watch the video, in
   * a well, opens the same player in place: how to do it mid-set.
   */
  readonly look?: 'picture' | 'button' | undefined
  readonly testID: string
}): React.JSX.Element {
  const [playing, setPlaying] = useState(false)
  const playable = embedUrl !== null && Platform.OS === 'web'
  if (playing && embedUrl !== null) {
    return (
      <View style={styles.frame} testID={`${testID}-player`}>
        <iframe
          src={playingUrl(embedUrl)}
          title={label}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          style={FRAME_STYLE}
        />
      </View>
    )
  }
  return (
    <Stack gap="label" testID={testID}>
      {playable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Play ${label}`}
          onPress={() => {
            setPlaying(true)
          }}
          testID={`${testID}-play`}
        >
          {look === 'button' ? (
            <View style={styles.button}>
              <View style={[styles.disc, styles.quiet]}>
                <Icon name="video" />
              </View>
              <Text variant="label">Watch the video</Text>
            </View>
          ) : /* A player with no picture of its own — a Vimeo link — still plays where it is. */
          thumbnail === null ? (
            <View style={styles.frame} />
          ) : (
            <Thumbnail uri={thumbnail} label={label} />
          )}
          {look === 'button' ? null : (
            <View style={styles.mark}>
              <View style={styles.disc}>
                <Icon name="video" tone="onAccent" />
              </View>
            </View>
          )}
        </Pressable>
      ) : thumbnail === null || look === 'button' ? null : (
        // Where it cannot play in place — off the web — the picture opens it, as the button below
        // does: on the web a tapped picture plays, and a phone's did nothing (#77).
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Watch ${label}`}
          onPress={() => {
            void Linking.openURL(url)
          }}
          testID={`${testID}-picture`}
        >
          <Thumbnail uri={thumbnail} label={label} />
        </Pressable>
      )}
      {playable ? null : <NavButton title="Watch the video" href={url} testID={`${testID}-link`} />}
    </Stack>
  )
}

/** A DOM element's style, not React Native's: the player is the browser's own frame. */
const FRAME_STYLE = { width: '100%', height: '100%', border: 0 } as const

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.control,
    overflow: 'hidden',
    backgroundColor: color.surfaceRaised,
  },
  mark: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.xl,
    borderRadius: radius.control,
    borderWidth: stroke.hairline,
    borderColor: color.border,
    backgroundColor: color.bg,
  },
  quiet: { backgroundColor: color.surfaceRaised },
  disc: {
    width: CONTROL_HEIGHT,
    height: CONTROL_HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
