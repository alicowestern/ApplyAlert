import React, { useState } from 'react';
import { Alert, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { Check, Plus } from 'lucide-react-native';
import { CardList } from '../../../components/Card';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import { itemsLeft, leftToDo, type ChecklistItem } from '../../../domain/checklist';

interface ChecklistProps {
  items: readonly ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
}

export function Checklist({ items, onChange }: ChecklistProps) {
  const { colors, fonts } = useAppTheme();
  const [newItem, setNewItem] = useState('');
  const left = itemsLeft(items);

  const toggle = (index: number) => onChange(items.map((item, i) => (i === index ? { ...item, done: !item.done } : item)));
  const remove = (index: number) =>
    Alert.alert('Remove from the list?', items[index]?.title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => onChange(items.filter((_, i) => i !== index)) },
    ]);
  const add = () => {
    const title = newItem.trim();
    if (!title) return;
    onChange([...items, { title, done: false }]);
    setNewItem('');
  };

  return (
    <View style={styles.group}>
      <View style={styles.heading}>
        <Typography variant="heading2" accessibilityRole="header" style={styles.title}>
          {left === 0 ? 'Everything is ready' : leftToDo(left)}
        </Typography>
        <Typography variant="label" color={colors.textSecondary}>{`${items.length - left} of ${items.length}`}</Typography>
      </View>
      <View style={styles.progress} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {items.map((_, index) => (
          <View key={index} style={[styles.step, { backgroundColor: index < items.length - left ? colors.primary[600] : colors.track }]} />
        ))}
      </View>
      <CardList testID="checklist">
        {items.map((item, index) => (
          <TouchableOpacity
            key={index}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.done }}
            accessibilityLabel={[item.title, item.note].filter(Boolean).join(', ')}
            accessibilityHint="Hold to remove"
            activeOpacity={0.6}
            onPress={() => toggle(index)}
            onLongPress={() => remove(index)}
            style={styles.row}
          >
            <View
              style={[
                styles.box,
                item.done ? { backgroundColor: colors.primary[600], borderColor: colors.primary[600] } : { borderColor: colors.control },
              ]}
            >
              {item.done && <Check size={18} strokeWidth={3} color={colors.textInverse} />}
            </View>
            <View style={styles.texts}>
              <Typography variant="subtitle" color={item.done ? colors.textSecondary : colors.textPrimary}>{item.title}</Typography>
              {item.note && <Typography variant="bodySmall" color={colors.textSecondary}>{item.note}</Typography>}
            </View>
          </TouchableOpacity>
        ))}
        <View style={styles.row}>
          <Plus size={24} color={colors.primary[600]} style={styles.plus} />
          <TextInput
            testID="checklist-add"
            accessibilityLabel="Add something to do"
            placeholder="Add something to do"
            placeholderTextColor={colors.textTertiary}
            value={newItem}
            onChangeText={setNewItem}
            onSubmitEditing={add}
            onBlur={add}
            submitBehavior="submit"
            returnKeyType="done"
            maxLength={120}
            style={[styles.input, fonts.medium, { color: colors.textPrimary }]}
          />
        </View>
      </CardList>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingHorizontal: 6 },
  title: { flex: 1 },
  progress: { flexDirection: 'row', gap: 5, paddingHorizontal: 6 },
  step: { flex: 1, height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66, paddingVertical: 12 },
  box: { width: 28, height: 28, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 1 },
  plus: { marginHorizontal: 2 },
  input: { flex: 1, fontSize: 16, padding: 0, minHeight: 40 },
});
