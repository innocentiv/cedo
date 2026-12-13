import { StyleSheet, View } from 'react-native'
import type { WeekDay as Day } from '@cedo/contract'
import { Text } from '../text.tsx'
import { WEEK_DAY, color, stroke } from '../tokens.ts'
import { AreaMix } from './area-mix.tsx'

/**
 * A day of the week's strip (#25): its initial and date over a mark. A day trained holds what it
 * worked, by area (`areaMix`); one gone by without a session is the raised ground; today is ringed
 * in chalk; a day still to come is open — a plan is a sequence, so nothing is shown on it.
 */
export function WeekDay({
  day,
  testID,
}: {
  readonly day: Day
  readonly testID: string
}): React.JSX.Element {
  return (
    <View
      accessibilityLabel={`${day.initial} ${String(day.date)}${day.trained ? ', trained' : ''}`}
      testID={testID}
      style={styles.day}
    >
      <Text variant="dayMark" tone={day.today ? 'default' : 'muted'}>
        {`${day.initial} ${String(day.date)}`}
      </Text>
      <View
        style={[
          styles.mark,
          day.trained || day.today || day.ahead ? null : styles.past,
          day.ahead ? styles.ahead : null,
          day.today ? styles.today : null,
        ]}
      >
        <AreaMix mix={day.mix} stacked />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  day: { flex: 1, minWidth: 0, alignItems: 'center', gap: WEEK_DAY.gap },
  mark: {
    alignSelf: 'stretch',
    height: WEEK_DAY.height,
    borderRadius: WEEK_DAY.radius,
    overflow: 'hidden',
  },
  past: { backgroundColor: color.surface },
  ahead: { borderWidth: stroke.hairline, borderColor: color.border },
  today: { borderWidth: stroke.bold, borderColor: color.text, padding: WEEK_DAY.inset },
})
