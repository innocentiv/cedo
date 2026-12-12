import { StyleSheet, View } from 'react-native'
import { Icon, type IconName } from '../art/icon.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { color, space, stroke } from '../tokens.ts'

interface Stat {
  readonly value: string
  readonly label: string
  /** A glyph before the value: a personal best's trophy. */
  readonly icon?: IconName | undefined
  /** `best`: the value in green, as every personal best is. */
  readonly tone?: 'default' | 'best' | undefined
  readonly testID?: string | undefined
}

/**
 * What something came to, at a glance: a few numbers side by side, each over its name, ruled above
 * and below and between — a finished session's time, its working sets, its personal bests.
 */
export function Stats({ stats }: { readonly stats: readonly Stat[] }): React.JSX.Element {
  return (
    <View style={styles.row}>
      {stats.map((stat, at) => (
        <View key={stat.label} style={[styles.cell, at === 0 ? null : styles.ruled]}>
          <Stack direction="row" align="center" gap="label">
            {stat.icon === undefined ? null : (
              <Icon name={stat.icon} tone={stat.tone ?? 'default'} size="inline" />
            )}
            <Text variant="number" tone={stat.tone ?? 'default'} testID={stat.testID}>
              {stat.value}
            </Text>
          </Stack>
          <Text variant="meta" tone="muted">
            {stat.label}
          </Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderTopWidth: stroke.hairline,
    borderBottomWidth: stroke.hairline,
    borderColor: color.border,
  },
  cell: { flex: 1, minWidth: 0, paddingVertical: space.md },
  ruled: { borderLeftWidth: stroke.hairline, borderColor: color.border, paddingLeft: space.md },
})
