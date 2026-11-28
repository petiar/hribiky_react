import { useEffect, useState } from 'react'
import {
    StyleSheet, View, Text, TextInput, TouchableOpacity,
    ScrollView, ActivityIndicator, Alert
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useTranslation } from 'react-i18next'
import NetInfo from '@react-native-community/netinfo'
import { Ionicons } from '@expo/vector-icons'
import { apiErrorCode, apiErrorMessage } from '../utils/apiErrors'

const API_URL = process.env.EXPO_PUBLIC_API_URL!
const API_KEY = process.env.EXPO_PUBLIC_API_KEY!

// Hľadanie pôvodného hríbika pri duplicite — rovnako ako web (MushroomReportService::DUPLICATE_RADIUS_METERS).
const DUPLICATE_RADIUS_METERS = 2000

// Typy hlásení prídu zo servera (GET /api/report-types, viď hribiky/web/docs/api/reports.md),
// takže nový typ pridaný na webe sa tu zobrazí bez novej verzie appky.
type ReportType = {
    type: string
    label: string
    help?: string
    requires_text?: boolean
    needs_duplicate_target?: boolean
}

type Candidate = { id: number; title: string; distance: number }

const formatDistance = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`)

export default function ReportScreen() {
    const { t, i18n } = useTranslation()
    const router = useRouter()
    const { id, title, latitude, longitude } = useLocalSearchParams<{ id: string; title?: string; latitude?: string; longitude?: string }>()
    const lang = i18n.language.split('-')[0]

    const [types, setTypes] = useState<ReportType[] | null>(null)
    const [loadError, setLoadError] = useState(false)
    const [selected, setSelected] = useState<ReportType | null>(null)
    const [candidates, setCandidates] = useState<Candidate[] | null>(null)
    // undefined = ešte nevybrané, null = „pôvodný nie je v zozname“
    const [duplicateOf, setDuplicateOf] = useState<number | null | undefined>(undefined)
    const [text, setText] = useState('')
    const [email, setEmail] = useState('')
    const [submitting, setSubmitting] = useState(false)

    // Web nemá angličtinu — server pre `en` vráti slovenské názvy, preto známe typy prekladáme tu.
    const labelOf = (rt: ReportType, field: 'label' | 'help') => {
        const key = `report.types.${rt.type}.${field}`
        return lang === 'en' && i18n.exists(key) ? t(key) : rt[field]
    }

    const loadTypes = () => {
        setLoadError(false)
        setTypes(null)
        fetch(`${API_URL}/report-types?lang=${lang}`)
            .then(async res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                const data = await res.json()
                if (!Array.isArray(data) || data.length === 0) throw new Error('Unexpected response')
                setTypes(data.filter(item => typeof item?.type === 'string' && typeof item?.label === 'string'))
            })
            .catch(err => {
                console.error('Report types error:', err)
                setLoadError(true)
            })
    }

    useEffect(() => {
        loadTypes()
        AsyncStorage.getItem('user_email').then(saved => { if (saved) setEmail(saved) })
    }, [lang])

    // Kandidáti na pôvodný hríbik — načítame až keď používateľ zvolí duplicitu.
    useEffect(() => {
        if (!selected?.needs_duplicate_target || candidates !== null || !latitude || !longitude) return
        fetch(`${API_URL}/mushrooms/nearby?latitude=${latitude}&longitude=${longitude}&radius=${DUPLICATE_RADIUS_METERS}`, {
            headers: { 'Api-Key': API_KEY },
        })
            .then(async res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                const data = await res.json()
                const list: Candidate[] = Array.isArray(data?.hribiky) ? data.hribiky : []
                setCandidates(list.filter(c => String(c.id) !== String(id)).slice(0, 10))
            })
            .catch(() => setCandidates([]))
    }, [selected])

    const needsDuplicate = !!selected?.needs_duplicate_target
    // Pri duplicite bez vybraného pôvodného hríbika ho treba opísať slovami (rovnako ako server).
    const textRequired = !!selected?.requires_text || (needsDuplicate && !duplicateOf)

    const submit = async () => {
        if (!selected) {
            Alert.alert(t('common.error'), t('report.errorType'))
            return
        }
        if (needsDuplicate && duplicateOf === undefined && (candidates?.length ?? 0) > 0) {
            Alert.alert(t('common.error'), t('report.errorDuplicate'))
            return
        }
        if (textRequired && !text.trim()) {
            Alert.alert(t('common.error'), t('report.errorText'))
            return
        }

        const netState = await NetInfo.fetch()
        if (!netState.isConnected || netState.isInternetReachable === false) {
            // Hlásenie nie je také dôležité ako nový hríbik — offline fronta preň nie je, len online.
            Alert.alert(t('common.error'), t('report.offline'))
            return
        }

        setSubmitting(true)
        try {
            const formData = new FormData()
            formData.append('type', selected.type)
            if (text.trim()) formData.append('text', text.trim())
            if (needsDuplicate && duplicateOf) formData.append('duplicate_of', String(duplicateOf))
            if (email.trim()) formData.append('email', email.trim())

            const res = await fetch(`${API_URL}/mushrooms/${id}/reports`, {
                method: 'POST',
                headers: { 'Api-Key': API_KEY },
                body: formData,
            })
            let data: any = null
            try { data = await res.json() } catch { /* ne-JSON odpoveď */ }

            if (res.ok && data?.status === 'ok') {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
                if (email.trim()) await AsyncStorage.setItem('user_email', email.trim())
                Alert.alert(t('report.success'), t('report.successMessage'), [
                    { text: t('addComment.successButton'), onPress: () => router.back() },
                ])
            } else {
                Alert.alert(t('common.error'), apiErrorMessage(t, apiErrorCode(res.status, data), data?.message ?? t('addComment.errorGeneral')))
            }
        } catch (e) {
            console.error('Report error:', e)
            Alert.alert(t('common.error'), t('addComment.errorConnection'))
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                <Text style={styles.backText}>{t('common.back')}</Text>
            </TouchableOpacity>

            <Text style={styles.heading}>{t('report.title')}</Text>
            {title ? <Text style={styles.subheading}>{title}</Text> : null}

            {types === null && !loadError && <ActivityIndicator style={{ marginTop: 24 }} size="large" color="#3B6D11" />}

            {loadError && (
                <View style={styles.center}>
                    <Text style={styles.errorText}>{t('report.errorLoad')}</Text>
                    <TouchableOpacity style={styles.retryBtn} onPress={loadTypes}>
                        <Text style={styles.retryText}>{t('detail.retry')}</Text>
                    </TouchableOpacity>
                </View>
            )}

            {types && (
                <>
                    <Text style={styles.label}>{t('report.typeLabel')}</Text>
                    {types.map(rt => {
                        const active = selected?.type === rt.type
                        return (
                            <TouchableOpacity
                                key={rt.type}
                                style={[styles.option, active && styles.optionActive]}
                                onPress={() => setSelected(rt)}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: active }}
                            >
                                <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={20} color={active ? '#3B6D11' : '#999'} />
                                <View style={styles.optionBody}>
                                    <Text style={styles.optionLabel}>{labelOf(rt, 'label')}</Text>
                                    {rt.help ? <Text style={styles.optionHelp}>{labelOf(rt, 'help')}</Text> : null}
                                </View>
                            </TouchableOpacity>
                        )
                    })}

                    {needsDuplicate && (
                        <>
                            <Text style={[styles.label, { marginTop: 12 }]}>{t('report.duplicateLabel')}</Text>
                            {candidates === null && <ActivityIndicator style={{ marginBottom: 12 }} color="#3B6D11" />}
                            {candidates?.map(c => {
                                const active = duplicateOf === c.id
                                return (
                                    <TouchableOpacity key={c.id} style={[styles.option, active && styles.optionActive]} onPress={() => setDuplicateOf(c.id)}>
                                        <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={20} color={active ? '#3B6D11' : '#999'} />
                                        <Text style={[styles.optionLabel, styles.optionBody]}>{c.title}</Text>
                                        <Text style={styles.optionHelp}>{formatDistance(c.distance)}</Text>
                                    </TouchableOpacity>
                                )
                            })}
                            {candidates !== null && (
                                <TouchableOpacity style={[styles.option, duplicateOf === null && styles.optionActive]} onPress={() => setDuplicateOf(null)}>
                                    <Ionicons name={duplicateOf === null ? 'radio-button-on' : 'radio-button-off'} size={20} color={duplicateOf === null ? '#3B6D11' : '#999'} />
                                    <Text style={[styles.optionHelp, styles.optionBody]}>
                                        {candidates.length > 0 ? t('report.duplicateNone') : t('report.duplicateEmpty')}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </>
                    )}

                    <Text style={[styles.label, { marginTop: 12 }]}>
                        {t('report.note')} {textRequired ? t('addComment.descriptionRequired') : <Text style={styles.optional}>{t('addComment.emailOptional')}</Text>}
                    </Text>
                    <TextInput
                        style={[styles.input, styles.textarea]}
                        value={text}
                        onChangeText={setText}
                        placeholder={t('report.notePlaceholder')}
                        placeholderTextColor="#aaa"
                        multiline
                        maxLength={2000}
                    />

                    <Text style={styles.label}>{t('addComment.email')} <Text style={styles.optional}>{t('addComment.emailOptional')}</Text></Text>
                    <TextInput
                        style={styles.input}
                        value={email}
                        onChangeText={setEmail}
                        placeholder={t('add.placeholderEmail')}
                        placeholderTextColor="#aaa"
                        keyboardType="email-address"
                        autoCapitalize="none"
                    />
                    <Text style={styles.hint}>{t('report.emailHelp')}</Text>

                    <TouchableOpacity
                        style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
                        onPress={submit}
                        disabled={submitting}
                    >
                        {submitting
                            ? <ActivityIndicator color="#fff" />
                            : <Text style={styles.submitText}>{t('report.submit')}</Text>
                        }
                    </TouchableOpacity>
                </>
            )}

            <View style={{ height: 40 }} />
        </ScrollView>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#fff' },
    backBtn: { padding: 16, paddingTop: 56 },
    backText: { fontSize: 15, color: '#3B6D11', fontWeight: '500' },
    heading: { fontSize: 24, fontWeight: '500', color: '#1a1a1a', paddingHorizontal: 16, marginBottom: 4 },
    subheading: { fontSize: 15, color: '#3B6D11', paddingHorizontal: 16, marginBottom: 20 },
    label: { fontSize: 13, fontWeight: '500', color: '#333', marginHorizontal: 16, marginBottom: 6 },
    optional: { fontSize: 12, color: '#aaa', fontWeight: '400' },
    hint: { fontSize: 12, color: '#888', marginHorizontal: 16, marginTop: -10, marginBottom: 8 },
    option: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        marginHorizontal: 16, marginBottom: 8, padding: 12,
        borderWidth: 0.5, borderColor: '#ddd', borderRadius: 8, backgroundColor: '#fafafa',
    },
    optionActive: { borderColor: '#3B6D11', borderWidth: 1, backgroundColor: '#f1f7ec' },
    optionBody: { flex: 1 },
    optionLabel: { fontSize: 15, color: '#1a1a1a' },
    optionHelp: { fontSize: 12, color: '#777', marginTop: 2 },
    input: {
        marginHorizontal: 16, marginBottom: 16,
        borderWidth: 0.5, borderColor: '#ddd',
        borderRadius: 8, padding: 12,
        fontSize: 15, color: '#1a1a1a',
        backgroundColor: '#fafafa',
    },
    textarea: { height: 100, textAlignVertical: 'top' },
    submitBtn: {
        margin: 16, padding: 16,
        backgroundColor: '#3B6D11', borderRadius: 10,
        alignItems: 'center',
    },
    submitBtnDisabled: { backgroundColor: '#aaa' },
    submitText: { color: '#fff', fontSize: 16, fontWeight: '500' },
    center: { alignItems: 'center', padding: 24 },
    errorText: { fontSize: 15, color: '#666', textAlign: 'center', marginBottom: 12 },
    retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#3B6D11' },
    retryText: { color: '#3B6D11', fontWeight: '500' },
})
