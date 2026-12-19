package com.kirinonakar.symvacas.calculator

import org.json.JSONObject

// Formula cells can depend on Ans, user functions or randomness. Only reuse
// summaries whose arguments consist of literal data and built-in flags.
internal class SummaryCache {
    private val tokens = Regex("[A-Za-z_]+")
    private val allowed = setOf("stats","correlation","categorical","overall","e","E")
    private data class Key(val source:String,val labels:Map<String,String>,val precision:Int,
                           val digits:Int,val angle:String,val unlimited:Boolean)
    private var last:Pair<Key,JSONObject>? = null

    suspend fun evaluate(source:String,labels:Map<String,String>,precision:Int,digits:Int,
                         angle:String,unlimited:Boolean,compute:suspend ()->JSONObject):JSONObject {
        if(tokens.findAll(source).any {it.value !in allowed})return compute()
        val key=Key(source,labels,precision,digits,angle,unlimited)
        last?.let {if(it.first==key)return it.second}
        return compute().also {if(it.optBoolean("ok"))last=key to it}
    }
}
