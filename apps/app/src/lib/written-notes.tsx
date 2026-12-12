import { useState } from 'react'
import { notesToKeep } from '@cedo/contract'
import { Card, Folded, Icon, IconButton, Input, Prose, Stack, Text } from '../ui/index.ts'

/**
 * Notes read first, and written on request (#51): whoever may change them sees them as everyone
 * else does, with Edit — so the writer reads what the reader will. Kept as the field is left, with
 * no Save, as before; what was kept shows at once, before the server's answer comes back.
 */
export function WrittenNotes({
  notes,
  onKeep,
  canEdit,
  placeholder,
  heading,
  fold,
  testID,
}: {
  readonly notes: string | null
  /** A change worth sending: `notesToKeep`'s, never the same notes again. */
  readonly onKeep: (notes: string | null) => void
  readonly canEdit: boolean
  readonly placeholder: string
  /** Said above them, beside their glyph, with Edit at its end: a plan's notes. */
  readonly heading?: string
  /** The lines shown before Show all, where the notes would push what follows them away. */
  readonly fold?: number
  readonly testID: string
}): React.JSX.Element | null {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(notes ?? '')
  const [shown, setShown] = useState(notes)
  // Notes changed elsewhere — another tab, the AI — are shown, unless they are being written here.
  const [seen, setSeen] = useState(notes)
  if (notes !== seen && !editing) {
    setSeen(notes)
    setShown(notes)
    setDraft(notes ?? '')
  }

  if (editing) {
    return (
      <Input
        value={draft}
        onChangeText={setDraft}
        placeholder={placeholder}
        autoCapitalize="sentences"
        autoFocus
        multiline
        onBlur={() => {
          const kept = notesToKeep(draft, shown)
          if (kept !== undefined) {
            setShown(kept)
            onKeep(kept)
          }
          setEditing(false)
        }}
        testID={testID}
      />
    )
  }

  const edit = (label: string, id: string) => (
    <IconButton
      name="edit"
      label={label}
      size="small"
      onPress={() => {
        setEditing(true)
      }}
      testID={`${testID}-${id}`}
    />
  )
  // On a ground of their own, so they read apart from the plan around them; none yet, the card
  // says what they are for, beside the same pencil.
  if (shown === null) {
    if (!canEdit) return null
    return (
      <Card>
        <Stack direction="row" align="center" gap="label">
          <Stack grow>
            <Text tone="faint">{placeholder}</Text>
          </Stack>
          {edit('Add notes', 'add')}
        </Stack>
      </Card>
    )
  }
  const editButton = canEdit ? edit('Edit notes', 'edit') : undefined
  return (
    <Card>
      <Stack gap="label">
        {heading === undefined ? null : (
          <Stack direction="row" align="center" gap="label">
            <Icon name="notes" tone="muted" />
            <Stack grow>
              <Text variant="rowTitle" tone="muted">
                {heading}
              </Text>
            </Stack>
            {editButton}
          </Stack>
        )}
        <Folded
          lines={fold ?? Number.POSITIVE_INFINITY}
          action={heading === undefined ? editButton : undefined}
          testID={testID}
        >
          <Prose text={shown} testID={`${testID}-read`} />
        </Folded>
      </Stack>
    </Card>
  )
}
