package com.kirinonakar.symvacas.calculator

import com.kirinonakar.symvacas.ui.visibleStatisticsColumns
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class WorkspaceCacheTest {
    @Test fun unchangedSnapshotsSerializeOnce() {
        val cache=SaveCache()
        var calls=0
        fun encode(value:Any?)=cache.encode("history",value) { calls++; value?.toString() ?: "[]" }
        val history=listOf(1,2)
        repeat(50) { assertEquals("[1, 2]",encode(history)) }
        assertEquals(1,calls)
        assertEquals("[1, 3]",encode(listOf(1,3)))
        assertEquals("[]",encode(null))
        assertEquals(3,calls)
    }

    @Test fun wideTablesKeepOnlyNearbyCells() {
        assertEquals(0..2,visibleStatisticsColumns(0,400,64,90f,3))
        assertEquals(0..4,visibleStatisticsColumns(0,400,64,90f,100))
        assertEquals(49..55,visibleStatisticsColumns(4564,400,64,90f,100))
        assertEquals(99,visibleStatisticsColumns(8664,400,64,90f,100).last)
    }

    @Test fun summariesReuseOnlyIdenticalLiteralInputs() = runBlocking {
        val cache=SummaryCache()
        var calls=0
        suspend fun evaluate(source:String,precision:Int=30)=cache.evaluate(source,emptyMap(),precision,10,"DEG",false) {
            calls++
            JSONObject().put("ok",true)
        }
        repeat(3) { evaluate("stats([1,2])") }
        assertEquals(1,calls)
        evaluate("stats([1,3])")
        evaluate("stats([1,3])",50)
        repeat(2) { evaluate("stats([Ans,3])") }
        assertEquals(5,calls)
    }
}
