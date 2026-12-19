package com.kirinonakar.symvacas.calculator

/** Only for snapshots replaced on edit. Mutable, in-place JSON must bypass this cache. */
internal class SaveCache {
    private val entries = mutableMapOf<String, Pair<Any?, String?>>()

    fun encode(key: String, snapshot: Any?, serialize: () -> String?): String? {
        val old = entries[key]
        if (old != null && old.first === snapshot) return old.second
        val encoded = serialize()
        entries[key] = snapshot to encoded
        return encoded
    }
}
