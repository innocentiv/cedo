import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CONTENT_MAX_WIDTH, SHEET_GRAB, color, gap, radius, space } from '../tokens.ts'
import { IconButton } from '../art/icon.tsx'
import { Stack } from './stack.tsx'
import { Text } from '../text.tsx'
import { useLayout } from '../use-layout.ts'

export interface SheetProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly title: string
  /** Before the title: what it is about, as a tile. */
  readonly lead?: React.ReactNode
  /** It holds cards, as a page does — an exercise over the library: drawn in the floor's colour. */
  readonly floor?: boolean
  readonly children: React.ReactNode
  readonly testID: string
}

/**
 * Something looked at without leaving where you are — how to do an exercise mid-set, a session's
 * menu. On a phone it rises from the bottom, under the thumb; on a desktop it opens in the middle,
 * where the eye already is, with no grab handle. A tap on the dimmed screen around it, or Close at
 * its title's end, puts it away. Never for a step of a flow: what is done in a sheet is done when it closes.
 */
export function Sheet({
  open,
  onClose,
  title,
  lead,
  floor = false,
  children,
  testID,
}: SheetProps): React.JSX.Element {
  const insets = useSafeAreaInsets()
  const desk = useLayout() === 'tablet'
  return (
    <Modal
      visible={open}
      transparent
      animationType={desk ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, desk ? styles.centred : null]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View
          testID={testID}
          style={[
            styles.sheet,
            floor ? styles.floor : null,
            desk ? styles.dialog : { paddingBottom: insets.bottom + space.lg },
          ]}
        >
          {desk ? null : <View style={styles.grab} />}
          <View style={[styles.gutter, styles.head]}>
            {lead}
            <Stack grow>
              <Text variant="titleCompact">{title}</Text>
            </Stack>
            <IconButton name="close" label="Close" onPress={onClose} testID={`${testID}-close`} />
          </View>
          {/* A focused field above the keyboard, as a browser keeps it: see `Screen`. */}
          <ScrollView
            contentContainerStyle={[styles.gutter, styles.body]}
            automaticallyAdjustKeyboardInsets
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.scrim },
  centred: { justifyContent: 'center', padding: space.xl },
  sheet: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    maxHeight: '85%',
    alignSelf: 'center',
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    paddingTop: space.md,
    gap: space.md,
  },
  /**
   * The side padding, on the title and inside the scroll — not on the sheet — so the scroll runs to
   * the sheet's edge and its bar sits in the gutter, not over the content (#61).
   */
  gutter: { paddingHorizontal: space.lg },
  floor: { backgroundColor: color.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: gap.group },
  dialog: { borderRadius: radius.card, paddingTop: space.lg, paddingBottom: space.lg },
  /** The grab handle, centred at the sheet's top: it can be put away. */
  grab: {
    alignSelf: 'center',
    width: SHEET_GRAB.width,
    height: SHEET_GRAB.height,
    borderRadius: radius.pill,
    backgroundColor: color.border,
  },
  body: { gap: space.lg, paddingBottom: space.md },
})
