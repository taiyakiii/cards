import { A as e, C as t, D as n, E as r, F as i, I as a, L as o, M as s, N as c, O as l, P as u, S as d, T as f, _ as p, a as m, b as h, c as g, d as _, f as v, g as y, h as ee, i as te, j as ne, k as re, l as ie, m as ae, n as b, o as oe, p as se, r as ce, s as le, t as ue, u as de, v as fe, w as x, x as pe, y as me } from "../share.js";
// src/full/zxing_full.js
function S(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function C(e) {
	if (Array.isArray(e)) return e;
}
function he(e, t, n) {
	return t in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function w(e) {
	if (typeof Symbol < "u" && e[Symbol.iterator] != null || e["@@iterator"] != null) return Array.from(e);
}
function T(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r = [], i = !0, a = !1, o, s;
		try {
			for (n = n.call(e); !(i = (o = n.next()).done) && (r.push(o.value), !(t && r.length === t)); i = !0);
		} catch (e) {
			a = !0, s = e;
		} finally {
			try {
				!i && n.return != null && n.return();
			} finally {
				if (a) throw s;
			}
		}
		return r;
	}
}
function E() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function ge(e, t) {
	return C(e) || T(e, t) || D(e, t) || E();
}
function _e(e) {
	return C(e) || w(e) || D(e) || E();
}
function D(e, t) {
	if (e) {
		if (typeof e == "string") return S(e, t);
		var n = Object.prototype.toString.call(e).slice(8, -1);
		if (n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set") return Array.from(e);
		if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return S(e, t);
	}
}
async function O() {
	let e = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
	var t, n, r = e, i = !!globalThis.window, a = !!globalThis.WorkerGlobalScope;
	(n = globalThis.process) != null && (t = n.versions) != null && t.node && globalThis.process;
	var o = "./this.program", s = (e, t) => {
		throw t;
	}, c = void 0, l = "";
	function u(e) {
		return r.locateFile ? r.locateFile(e, l) : l + e;
	}
	var d, f;
	if (i || a || typeof fetch == "function") {
		try {
			l = new URL(".", c).href;
		} catch {}
		a && (f = (e) => {
			var t = new XMLHttpRequest();
			return t.open("GET", e, !1), t.responseType = "arraybuffer", t.send(null), new Uint8Array(t.response);
		}), d = async (e) => {
			var t = await fetch(e, { credentials: "same-origin" });
			if (t.ok) return t.arrayBuffer();
			throw Error(t.status + " : " + t.url);
		};
	}
	var p = console.log.bind(console), m = console.error.bind(console), h, g = !1, _;
	class v {}
	class y extends v {
		constructor(e) {
			super(), this.excPtr = e;
		}
	}
	function ee() {
		return Dn.buffer;
	}
	function te() {
		var e;
		if (!(x != null && (e = x.buffer) != null && e.resizable)) {
			var t = ee();
			x = new Int8Array(t), Dt = new Int16Array(t), r.HEAPU8 = P = new Uint8Array(t), Y = new Uint16Array(t), Ot = new Int32Array(t), O = new Uint32Array(t), wt = new Float32Array(t), Tt = new Float64Array(t);
		}
	}
	function ne() {
		var e = r.preRun;
		e && (typeof e == "function" && (e = [e]), S.push(...e)), pe(S);
	}
	function re() {
		jn.Da();
	}
	function ie() {
		var e = r.postRun;
		e && (typeof e == "function" && (e = [e]), me.push(...e)), pe(me);
	}
	function ae(e) {
		var t;
		throw (t = r.onAbort) == null || t.call(r, e), e = `Aborted(${e})`, m(e), g = !0, e += ". Build with -sASSERTIONS for more info.", new WebAssembly.RuntimeError(e);
	}
	var b;
	function oe() {
		return u("zxing_full.wasm");
	}
	function se(e) {
		if (e == b && h) return new Uint8Array(h);
		if (f) return f(e);
		throw "both async and sync fetching of the wasm failed";
	}
	async function ce(e) {
		if (!h) try {
			return await d(e);
		} catch {}
		return se(e);
	}
	async function le(e, t) {
		try {
			var n = await ce(e);
			return await WebAssembly.instantiate(n, t);
		} catch (e) {
			m(`failed to asynchronously prepare wasm: ${e}`), ae(e);
		}
	}
	async function ue(e, t, n) {
		if (!e) try {
			var r = fetch(t, { credentials: "same-origin" });
			return await WebAssembly.instantiateStreaming(r, n);
		} catch (e) {
			m(`wasm streaming compile failed: ${e}`), m("falling back to ArrayBuffer instantiation");
		}
		return le(t, n);
	}
	function de() {
		return { a: An };
	}
	class fe {
		constructor(e) {
			he(this, "name", "ExitStatus"), this.message = `Program terminated with exit(${e})`, this.status = e;
		}
	}
	var x, pe = (e) => {
		for (; e.length > 0;) e.shift()(r);
	}, me = [], S = [], C = !0, w = (e) => bn(e), T = () => Sn(), E = [], D = (e) => {
		var t = E[e];
		return t || (E[e] = t = On.get(e)), t;
	}, O;
	class k {
		set_type(e) {
			O[this.ptr + 4 >> 2] = e;
		}
		get_type() {
			return O[this.ptr + 4 >> 2];
		}
		set_destructor(e) {
			O[this.ptr + 8 >> 2] = e;
		}
		get_destructor() {
			return O[this.ptr + 8 >> 2];
		}
		set_caught(e) {
			e = +!!e, x[this.ptr + 12] = e;
		}
		get_caught() {
			return x[this.ptr + 12] != 0;
		}
		set_rethrown(e) {
			e = +!!e, x[this.ptr + 13] = e;
		}
		get_rethrown() {
			return x[this.ptr + 13] != 0;
		}
		init(e, t) {
			this.set_adjusted_ptr(0), this.set_type(e), this.set_destructor(t);
		}
		set_adjusted_ptr(e) {
			O[this.ptr + 16 >> 2] = e;
		}
		get_adjusted_ptr() {
			return O[this.ptr + 16 >> 2];
		}
		constructor(e) {
			this.excPtr = e, this.ptr = e - 24;
		}
	}
	var A = [], j = 0, M = null, N = (e) => yn(e), ve = (e) => {
		var t = M == null ? void 0 : M.excPtr;
		if (!t) return N(0), 0;
		var n = new k(t);
		n.set_adjusted_ptr(t);
		var r = n.get_type();
		if (!r) return N(0), t;
		for (var i of e) {
			if (!i || i === r) break;
			var a = n.ptr + 16;
			if (Tn(i, r, a)) return N(i), t;
		}
		return N(r), t;
	}, ye = (e) => {
		throw e;
	}, be = (e) => {
		throw e;
	}, P, xe = globalThis.TextDecoder && new TextDecoder(), Se = (e, t, n, r) => {
		var i = t + n;
		if (r) return i;
		for (; e[t] && !(t >= i);) ++t;
		return t;
	}, Ce = function(e) {
		let t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, n = arguments.length > 2 ? arguments[2] : void 0, r = arguments.length > 3 ? arguments[3] : void 0;
		var i = Se(e, t, n, r);
		if (i - t > 16 && e.buffer && xe) return xe.decode(e.subarray(t, i));
		for (var a = ""; t < i;) {
			var o = e[t++];
			if (!(o & 128)) a += String.fromCharCode(o);
			else {
				var s = e[t++] & 63;
				if ((o & 224) == 192) a += String.fromCharCode((o & 31) << 6 | s);
				else {
					var c = e[t++] & 63;
					if (o = (o & 240) == 224 ? (o & 15) << 12 | s << 6 | c : (o & 7) << 18 | s << 12 | c << 6 | e[t++] & 63, o < 65536) a += String.fromCharCode(o);
					else {
						var l = o - 65536;
						a += String.fromCharCode(55296 | l >> 10, 56320 | l & 1023);
					}
				}
			}
		}
		return a;
	}, we = {}, Te = (e, t, n) => {
		var r = t == null && e >= 1024 && e < 433528;
		if (r) {
			var i = we[e];
			if (i != null) return i;
		}
		return i = e ? Ce(P, e, t, n) : "", r && (we[e] = i), i;
	};
	function F(e) {
		return this.fromWireType(O[e >> 2]);
	}
	var Ee = (e) => {
		for (; e.length;) {
			var t = e.pop();
			e.pop()(t);
		}
	}, De = (e) => xn(e), I = {}, L = {}, R = {};
	class z extends Error {
		constructor(e) {
			super(e), this.name = "BindingError";
		}
	}
	var B = (e) => {
		throw new z(e);
	}, V = {};
	function Oe(e, t) {
		let n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : {};
		var r = t.name;
		if (e || B(`type "${r}" must have a positive integer typeid pointer`), R[e]) {
			if (n.ignoreDuplicateRegistrations) return;
			B(`Cannot register type '${r}' twice`);
		}
		if (R[e] = t, delete V[e], L[e]) {
			var i = L[e];
			delete L[e], i.forEach((e) => e());
		}
	}
	function H(e, t) {
		return Oe(e, t, arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : {});
	}
	class ke extends Error {
		constructor(e) {
			super(e), this.name = "InternalError";
		}
	}
	var Ae = (e) => {
		throw new ke(e);
	}, U = (e, t, n) => {
		e.forEach((e) => V[e] = t);
		function r(t) {
			var r = n(t);
			r.length !== e.length && Ae("Mismatched type converter count");
			for (var i = 0; i < e.length; ++i) H(e[i], r[i]);
		}
		var i = Array(t.length), a = [], o = 0;
		for (let e of t.entries()) {
			let t = ge(e, 2), n = t[0], u = t[1];
			if (R[u]) i[n] = R[u];
			else {
				var s, c, l;
				a.push(u), ((l = (s = L)[c = u]) == null ? s[c] = [] : l).push(() => {
					i[n] = R[u], ++o, o === a.length && r(i);
				});
			}
		}
		a.length === 0 && r(i);
	}, je = (e, t) => P.fill(0, e, e + t), Me = {}, W = (e) => {
		var t = e, n = e >= 1024 && e < 433528;
		if (n) {
			var r = Me[t];
			if (r != null) return r;
		}
		for (var i = "";;) {
			var a = P[e++];
			if (!a) break;
			i += String.fromCharCode(a);
		}
		return n && (Me[t] = i), i;
	}, Ne = !1, Pe = () => {}, Fe = (e) => {
		e.smartPtr ? e.smartPtrType.rawDestructor(e.smartPtr) : e.ptrType.registeredClass.rawDestructor(e.ptr);
	}, Ie = (e) => {
		--e.count.value, e.count.value === 0 && Fe(e);
	}, G = (e) => globalThis.FinalizationRegistry ? (Ne = new FinalizationRegistry((e) => {
		Ie(e.$$);
	}), G = (e) => {
		var t = e.$$;
		if (t.smartPtr) {
			var n = { $$: t };
			Ne.register(e, n, e);
		}
		return e;
	}, Pe = (e) => Ne.unregister(e), G(e)) : (G = (e) => e, e), Le = [], Re = (e) => ({
		count: e.count,
		deleteScheduled: e.deleteScheduled,
		preservePointerOnDelete: e.preservePointerOnDelete,
		ptr: e.ptr,
		ptrType: e.ptrType,
		smartPtr: e.smartPtr,
		smartPtrType: e.smartPtrType
	}), ze = (e) => {
		B(function(e) {
			return e.$$.ptrType.registeredClass.name;
		}(e) + " instance already deleted");
	};
	function Be() {}
	function Ve(e, t, n, r, i, a, o, s) {
		this.name = e, this.constructor = t, this.instancePrototype = n, this.rawDestructor = r, this.baseClass = i, this.getActualType = a, this.upcast = o, this.downcast = s, this.pureVirtualFunctions = [];
	}
	var He = (e) => {
		if (e === null) return "null";
		var t = typeof e;
		return t === "object" || t === "array" || t === "function" ? e.toString() : "" + e;
	}, Ue = (e, t, n) => {
		for (; t !== n;) t.upcast || B(`Expected null or instance of ${n.name}, got an instance of ${t.name}`), e = t.upcast(e), t = t.baseClass;
		return e;
	};
	function We(e, t) {
		if (t === null) return this.isReference && B(`null is not a valid ${this.name}`), 0;
		t.$$ || B(`Cannot pass "${He(t)}" as a ${this.name}`), t.$$.ptr || B(`Cannot pass deleted object as a pointer of type ${this.name}`);
		var n = t.$$.ptrType.registeredClass;
		return Ue(t.$$.ptr, n, this.registeredClass);
	}
	var Ge = [], K = [
		0,
		1,
		,
		1,
		null,
		1,
		!0,
		1,
		!1,
		1
	], q = {
		toValue: (e) => (e || B(`Cannot use deleted val. handle = ${e}`), K[e]),
		toHandle: (e) => {
			switch (e) {
				case void 0: return 2;
				case null: return 4;
				case !0: return 6;
				case !1: return 8;
				default: {
					let t = Ge.pop() || K.length;
					return K[t] = e, K[t + 1] = 1, t;
				}
			}
		}
	};
	function Ke(e, t) {
		var n;
		if (t === null) return this.isReference && B(`null is not a valid ${this.name}`), this.isSmartPointer ? (n = this.rawConstructor(), e !== null && e.push(this.rawDestructor, n), n) : 0;
		t && t.$$ || B(`Cannot pass "${He(t)}" as a ${this.name}`), t.$$.ptr || B(`Cannot pass deleted object as a pointer of type ${this.name}`), !this.isConst && t.$$.ptrType.isConst && B(`Cannot convert argument of type ${t.$$.smartPtrType ? t.$$.smartPtrType.name : t.$$.ptrType.name} to parameter type ${this.name}`);
		var r = t.$$.ptrType.registeredClass;
		if (n = Ue(t.$$.ptr, r, this.registeredClass), this.isSmartPointer) switch (t.$$.smartPtr === void 0 && B("Passing raw pointer to smart pointer is illegal"), this.sharingPolicy) {
			case 0:
				t.$$.smartPtrType === this ? n = t.$$.smartPtr : B(`Cannot convert argument of type ${t.$$.smartPtrType ? t.$$.smartPtrType.name : t.$$.ptrType.name} to parameter type ${this.name}`);
				break;
			case 1:
				n = t.$$.smartPtr;
				break;
			case 2:
				if (t.$$.smartPtrType === this) n = t.$$.smartPtr;
				else {
					var i = t.clone();
					n = this.rawShare(n, q.toHandle(() => i.delete())), e !== null && e.push(this.rawDestructor, n);
				}
				break;
			default: B("Unsupported sharing policy");
		}
		return n;
	}
	var qe = (e, t, n) => {
		if (t === n) return e;
		if (n.baseClass === void 0) return null;
		var r = qe(e, t, n.baseClass);
		return r === null ? null : n.downcast(r);
	}, Je = (e, t) => {
		for (t === void 0 && B("ptr should not be undefined"); e.baseClass;) t = e.upcast(t), e = e.baseClass;
		return t;
	}, Ye = /* @__PURE__ */ new Map(), Xe = (e, t) => (t = Je(e, t), Ye.get(t)), Ze = (e, t) => (t.ptrType && t.ptr || Ae("makeClassHandle requires ptr and ptrType"), !!t.smartPtrType != !!t.smartPtr && Ae("Both smartPtrType and smartPtr must be specified"), t.count = { value: 1 }, G(Object.create(e, { $$: {
		value: t,
		writable: !0
	} }))), Qe = {};
	function $e(e) {
		var t = this.getPointee(e);
		if (!t) return this.destructor(e), null;
		var n = Xe(this.registeredClass, t);
		if (n !== void 0) {
			if (n.$$.count.value === 0) return n.$$.ptr = t, n.$$.smartPtr = e, n.clone();
			var r = n.clone();
			return this.destructor(e), r;
		}
		function i() {
			return this.isSmartPointer ? Ze(this.registeredClass.instancePrototype, {
				ptrType: this.pointeeType,
				ptr: t,
				smartPtrType: this,
				smartPtr: e
			}) : Ze(this.registeredClass.instancePrototype, {
				ptrType: this,
				ptr: e
			});
		}
		var a = Qe[this.registeredClass.getActualType(t)];
		if (!a) return i.call(this);
		var o = this.isConst ? a.constPointerType : a.pointerType, s = qe(t, this.registeredClass, o.registeredClass);
		return s === null ? i.call(this) : this.isSmartPointer ? Ze(o.registeredClass.instancePrototype, {
			ptrType: o,
			ptr: s,
			smartPtrType: this,
			smartPtr: e
		}) : Ze(o.registeredClass.instancePrototype, {
			ptrType: o,
			ptr: s
		});
	}
	function et(e, t) {
		if (t === null) return this.isReference && B(`null is not a valid ${this.name}`), 0;
		t.$$ || B(`Cannot pass "${He(t)}" as a ${this.name}`), t.$$.ptr || B(`Cannot pass deleted object as a pointer of type ${this.name}`), t.$$.ptrType.isConst && B(`Cannot convert argument of type ${t.$$.ptrType.name} to parameter type ${this.name}`);
		var n = t.$$.ptrType.registeredClass;
		return Ue(t.$$.ptr, n, this.registeredClass);
	}
	function tt(e, t, n, r, i, a, o, s, c, l, u) {
		this.name = e, this.registeredClass = t, this.isReference = n, this.isConst = r, this.isSmartPointer = i, this.pointeeType = a, this.sharingPolicy = o, this.rawGetPointee = s, this.rawConstructor = c, this.rawShare = l, this.rawDestructor = u, !i && t.baseClass === void 0 ? this.toWireType = r ? We : et : (this.toWireType = Ke, i && (this.usesDestructor = !0));
	}
	var nt = (e, t) => Object.defineProperty(t, "name", { value: e }), rt = {}, it = (e, t, n) => (e = e.replace(/p/g, "i"), (0, rt[e])(t, ...n)), at = function(e, t) {
		let n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : [];
		return e.includes("j") ? it(e, t, n) : function(e) {
			return e;
		}(D(t)(...n));
	}, ot = (e, t) => function() {
		return at(e, t, [...arguments]);
	}, J = (e, t) => {
		e = W(e);
		var n = function() {
			return e.includes("j") ? ot(e, t) : D(t);
		}();
		return typeof n != "function" && B(`unknown function pointer with signature ${e}: ${t}`), n;
	}, st = (e, t, n) => {
		if (e[t].overloadTable === void 0) {
			var r = e[t];
			e[t] = function() {
				var r = [...arguments];
				return e[t].overloadTable[r.length] || B(`Function '${n}' called with an invalid number of arguments (${r.length}) - expects one of (${e[t].overloadTable})!`), e[t].overloadTable[r.length].apply(this, r);
			}, e[t].overloadTable = [], e[t].overloadTable[r.argCount] = r;
		}
	}, ct = (e, t) => Object.prototype.hasOwnProperty.call(e, t), lt = (e, t, n) => {
		ct(r, e) ? ((n === void 0 || r[e].overloadTable !== void 0 && r[e].overloadTable[n] !== void 0) && B(`Cannot register public name '${e}' twice`), st(r, e, e), r[e].overloadTable[n] && B(`Cannot register multiple overloads of a function with the same number of arguments (${n})!`), r[e].overloadTable[n] = t) : (r[e] = t, r[e].argCount = n);
	}, ut = (e) => {
		e = e.replace(/[^a-zA-Z0-9_]/g, "$");
		var t = e.charCodeAt(0);
		return t >= 48 && t <= 57 ? `_${e}` : e;
	}, dt = (e, t, n) => {
		ct(r, e) || Ae("Replacing nonexistent public symbol"), r[e].overloadTable !== void 0 && n !== void 0 ? r[e].overloadTable[n] = t : (r[e] = t, r[e].argCount = n);
	};
	class ft extends Error {}
	var pt = (e) => {
		var t = mn(e), n = W(t);
		return hn(t), n;
	}, mt = (e, t) => {
		var n = [], r = {};
		throw t.forEach(function e(t) {
			r[t] || R[t] || (V[t] ? V[t].forEach(e) : (n.push(t), r[t] = !0));
		}), new ft(`${e}: ` + n.map(pt).join([", "]));
	};
	function ht(e) {
		for (var t = 1; t < e.length; ++t) if (e[t] !== null && e[t].argStackAlloc) return !0;
		return !1;
	}
	var gt = {
		ftfd2: function(e, t, n, r, i, a, o, s, c) {
			return function(e, t) {
				var o = [], l = n(r, s(o, e), c(o, t));
				return i(o), a(l);
			};
		},
		ftfd3: function(e, t, n, r, i, a, o, s, c, l) {
			return function(e, t, o) {
				var u = [], d = n(r, s(u, e), c(u, t), l(u, o));
				return i(u), a(d);
			};
		},
		ftfd4: function(e, t, n, r, i, a, o, s, c, l, u) {
			return function(e, t, o, d) {
				var f = [], p = n(r, s(f, e), c(f, t), l(f, o), u(f, d));
				return i(f), a(p);
			};
		},
		ftfn0: function(e, t, n, r, i, a) {
			return function() {
				return a(n(r));
			};
		},
		ftfn2: function(e, t, n, r, i, a, o, s, c) {
			return function(e, t) {
				return a(n(r, s(null, e), c(null, t)));
			};
		},
		ftfn3: function(e, t, n, r, i, a, o, s, c, l) {
			return function(e, t, i) {
				return a(n(r, s(null, e), c(null, t), l(null, i)));
			};
		},
		ftfn4: function(e, t, n, r, i, a, o, s, c, l, u) {
			return function(e, t, i, o) {
				return a(n(r, s(null, e), c(null, t), l(null, i), u(null, o)));
			};
		},
		ftfs2: function(e, t, n, r, i, a, o, s, c, l, u) {
			return function(e, t) {
				var i = s(), o = n(r, l(null, e), u(null, t));
				return c(i), a(o);
			};
		},
		ftfs3: function(e, t, n, r, i, a, o, s, c, l, u, d) {
			return function(e, t, i) {
				var o = s(), f = n(r, l(null, e), u(null, t), d(null, i));
				return c(o), a(f);
			};
		},
		ftfs4: function(e, t, n, r, i, a, o, s, c, l, u, d, f) {
			return function(e, t, i, o) {
				var p = s(), m = n(r, l(null, e), u(null, t), d(null, i), f(null, o));
				return c(p), a(m);
			};
		},
		tffd1: function(e, t, n, r, i, a, o, s) {
			return function(e) {
				var t = [];
				n(r, o(t, this), s(t, e)), i(t);
			};
		},
		tffd2: function(e, t, n, r, i, a, o, s, c) {
			return function(e, t) {
				var a = [];
				n(r, o(a, this), s(a, e), c(a, t)), i(a);
			};
		},
		tffn1: function(e, t, n, r, i, a, o, s) {
			return function(e) {
				n(r, o(null, this), s(null, e));
			};
		},
		tffn2: function(e, t, n, r, i, a, o, s, c) {
			return function(e, t) {
				n(r, o(null, this), s(null, e), c(null, t));
			};
		},
		tffs1: function(e, t, n, r, i, a, o, s, c, l) {
			return function(e) {
				var t = s();
				n(r, o(null, this), l(null, e)), c(t);
			};
		},
		tffs2: function(e, t, n, r, i, a, o, s, c, l, u) {
			return function(e, t) {
				var i = s();
				n(r, o(null, this), l(null, e), u(null, t)), c(i);
			};
		},
		ttfd1: function(e, t, n, r, i, a, o, s) {
			return function(e) {
				var t = [], c = n(r, o(t, this), s(t, e));
				return i(t), a(c);
			};
		},
		ttfd2: function(e, t, n, r, i, a, o, s, c) {
			return function(e, t) {
				var l = [], u = n(r, o(l, this), s(l, e), c(l, t));
				return i(l), a(u);
			};
		},
		ttfn0: function(e, t, n, r, i, a, o) {
			return function() {
				return a(n(r, o(null, this)));
			};
		},
		ttfn1: function(e, t, n, r, i, a, o, s) {
			return function(e) {
				return a(n(r, o(null, this), s(null, e)));
			};
		},
		ttfn2: function(e, t, n, r, i, a, o, s, c) {
			return function(e, t) {
				return a(n(r, o(null, this), s(null, e), c(null, t)));
			};
		},
		ttfs1: function(e, t, n, r, i, a, o, s, c, l) {
			return function(e) {
				var t = s(), i = n(r, o(null, this), l(null, e));
				return c(t), a(i);
			};
		},
		ttfs2: function(e, t, n, r, i, a, o, s, c, l, u) {
			return function(e, t) {
				var i = s(), d = n(r, o(null, this), l(null, e), u(null, t));
				return c(i), a(d);
			};
		}
	};
	function _t(e) {
		for (var t, n = 1; n < e.length; ++n) if ((t = e[n]) != null && t.usesDestructor) return !0;
		return !1;
	}
	function vt(e, t, n, r, i, a) {
		var o = t.length;
		o < 2 && B("argTypes array size mismatch! Must at least get return value and receiver (this) types!");
		var s = t[1] !== null && n !== null, c = _t(t), l = ht(t), u = l && !a && !c;
		l && !u && (c = !0);
		var d = !t[0].isVoid, f = o - 2, p = t[0], m = t[1], h = [
			e,
			B,
			r,
			i,
			Ee,
			p.fromWireType.bind(p),
			m == null ? void 0 : m.toWireType.bind(m)
		];
		u && h.push(T, w);
		for (var g = 2; g < o; ++g) {
			var _ = t[g];
			h.push(_.toWireType.bind(_));
		}
		return nt(e, (0, gt[`${s ? "t" : "f"}${d ? "t" : "f"}${a ? "t" : "f"}${u ? "s" : c ? "d" : "n"}${f}`])(...h));
	}
	var yt = (e, t) => {
		for (var n = [], r = 0; r < e; r++) n.push(O[t + r * 4 >> 2]);
		return n;
	}, bt = (e) => {
		e = e.trim();
		let t = e.indexOf("(");
		return t === -1 ? e : e.slice(0, t);
	}, xt = [], St = (e) => {
		if (e > 9 && --K[e + 1] === 0) {
			var t = K[e];
			K[e] = void 0;
			var n = xt[e];
			n && (xt[e] = void 0, n(t)), Ge.push(e);
		}
	}, Ct = {
		name: "emscripten::val",
		fromWireType: (e) => {
			var t = q.toValue(e);
			return St(e), t;
		},
		toWireType: (e, t) => q.toHandle(t),
		readValueFromPointer: F
	}, wt, Tt, Et = (e, t) => {
		switch (t) {
			case 4: return function(e) {
				return this.fromWireType(wt[e >> 2]);
			};
			case 8: return function(e) {
				return this.fromWireType(Tt[e >> 3]);
			};
			default: throw TypeError(`invalid float width (${t}): ${e}`);
		}
	}, Dt, Ot, Y, kt = (e, t, n) => {
		switch (t) {
			case 1: return n ? (e) => x[e] : (e) => P[e];
			case 2: return n ? (e) => Dt[e >> 1] : (e) => Y[e >> 1];
			case 4: return n ? (e) => Ot[e >> 2] : (e) => O[e >> 2];
			default: throw TypeError(`invalid integer width (${t}): ${e}`);
		}
	}, At = (e, t, n) => {
		let r = (e, t) => {
			let n = 0;
			return {
				next() {
					if (n >= e) return { done: !0 };
					let r = n;
					return n++, {
						value: t(r),
						done: !1
					};
				},
				[Symbol.iterator]() {
					return this;
				}
			};
		};
		e[Symbol.iterator] || (e[Symbol.iterator] = function() {
			let e = this[t]();
			return r(e, (e) => this[n](e));
		});
	}, jt = Object.assign({ optional: !0 }, Ct), Mt = (e) => {
		for (var t = 0, n = 0; n < e.length; ++n) {
			var r = e.codePointAt(n);
			r <= 127 ? t++ : r <= 2047 ? t += 2 : r <= 65535 ? t += 3 : (t += 4, n++);
		}
		return t;
	}, Nt = (e, t, n, r) => {
		if (!(r > 0)) return 0;
		for (var i = n, a = n + r - 1, o = 0; o < e.length; ++o) {
			var s = e.codePointAt(o);
			if (s <= 127) {
				if (n >= a) break;
				t[n++] = s;
			} else if (s <= 2047) {
				if (n + 1 >= a) break;
				t[n++] = 192 | s >> 6, t[n++] = 128 | s & 63;
			} else if (s <= 65535) {
				if (n + 2 >= a) break;
				t[n++] = 224 | s >> 12, t[n++] = 128 | s >> 6 & 63, t[n++] = 128 | s & 63;
			} else {
				if (n + 3 >= a) break;
				t[n++] = 240 | s >> 18, t[n++] = 128 | s >> 12 & 63, t[n++] = 128 | s >> 6 & 63, t[n++] = 128 | s & 63, o++;
			}
		}
		return t[n] = 0, n - i;
	}, Pt = (e, t, n) => Nt(e, P, t, n), Ft = globalThis.TextDecoder ? new TextDecoder("utf-16le") : void 0, It = (e, t, n) => {
		var r = e >> 1, i = Se(Y, r, Math.floor(t / 2), n);
		if (i - r > 16 && Ft) return Ft.decode(Y.subarray(r, i));
		for (var a = "", o = r; o < i; ++o) {
			var s = Y[o];
			a += String.fromCharCode(s);
		}
		return a;
	}, Lt = (e, t, n) => {
		for (var r = "", i = e >> 2, a = 0; !(a * 4 + 4 > t); a++) {
			var o = O[i + a];
			if (!o && !n) break;
			r += String.fromCodePoint(o);
		}
		return r;
	}, Rt = (e) => e.length * 2, zt = (e) => {
		for (var t = 0, n = 0; n < e.length; ++n) e.codePointAt(n) > 65535 && n++, t += 4;
		return t;
	}, Bt = function(e, t) {
		let n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : 0x7fffffff;
		if (n < 2) return 0;
		n -= 2;
		for (var r = t, i = n < e.length * 2 ? Math.floor(n / 2) : e.length, a = 0; a < i; ++a) {
			var o = e.charCodeAt(a);
			Dt[t >> 1] = o, t += 2;
		}
		return Dt[t >> 1] = 0, t - r;
	}, Vt = function(e, t) {
		let n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : 0x7fffffff;
		if (n < 4) return 0;
		for (var r = t, i = r + n - 4, a = 0; a < e.length; ++a) {
			var o = e.codePointAt(a);
			if (o > 65535 && a++, Ot[t >> 2] = o, t += 4, t + 4 > i) break;
		}
		return Ot[t >> 2] = 0, t - r;
	}, Ht = 0, Ut = [], Wt = (e) => {
		var t = Ut.length;
		return Ut.push(e), t;
	}, Gt = (e, t, n) => {
		var r = [], i = e(r, n);
		return r.length && (O[t >> 2] = q.toHandle(r)), i;
	}, Kt = {
		"2t1": (e, t) => (n, r, i, a) => Gt(e, i, new (q.toValue(n))(t(a))),
		"3t1": (e, t) => (n, r, i, a) => Gt(e, i, t(a))
	}, qt = (e, t) => {
		var n = R[e];
		return n === void 0 && B(`${t} has unknown type ${pt(e)}`), n;
	}, Jt = (e, t) => {
		for (var n = Array(e), r = 0; r < e; ++r) n[r] = qt(O[t + r * 4 >> 2], `parameter ${r}`);
		return n;
	}, Yt = (e) => q.toValue(O[e >> 2]), Xt = {}, Zt = (e) => {
		var t = Xt[e];
		return t === void 0 ? W(e) : t;
	}, Qt = (e) => {
		if (e instanceof fe || e == "unwind") return _;
		s(0, e);
	}, $t = () => C || Ht > 0, en = (e) => {
		if (_ = e, !$t()) {
			var t;
			(t = r.onExit) == null || t.call(r, e), g = !0;
		}
		s(0, new fe(e));
	}, tn = () => {
		if (!$t()) try {
			pn(_);
		} catch (e) {
			Qt(e);
		}
	}, nn = function(e) {
		var t = [...arguments].slice(1);
		if (!g) try {
			return e(...t);
		} catch (e) {
			Qt(e);
		} finally {
			tn();
		}
	}, X = /* @__PURE__ */ new Map(), rn = () => performance.now(), an = (e, t) => Math.ceil(e / t) * t, on = () => 0x80000000, sn = (e) => {
		var t = (e - Dn.buffer.byteLength + 65535) / 65536 | 0;
		try {
			return Dn.grow(t), te(), 1;
		} catch {}
	}, cn = {}, ln = () => o, Z = () => {
		if (!Z.strings) {
			var e, t, n = {
				USER: "web_user",
				LOGNAME: "web_user",
				PATH: "/",
				PWD: "/",
				HOME: "/home/web_user",
				LANG: ((e = (t = globalThis.navigator) == null ? void 0 : t.language) == null ? "C" : e).replace("-", "_") + ".UTF-8",
				_: ln()
			};
			for (var r in cn) cn[r] === void 0 ? delete n[r] : n[r] = cn[r];
			var i = [];
			for (var r in n) i.push(`${r}=${n[r]}`);
			Z.strings = i;
		}
		return Z.strings;
	}, un = (e, t) => t + 2097152 >>> 0 < 4194305 - !!e ? (e >>> 0) + t * 4294967296 : NaN, dn = [
		null,
		[],
		[]
	], fn = (e, t) => {
		var n = dn[e];
		!t || t === 10 ? ((e === 1 ? p : m)(Ce(n)), n.length = 0) : n.push(t);
	}, pn = (e) => {
		_ = e, en(e);
	};
	(() => {
		let e = Be.prototype;
		Object.assign(e, {
			isAliasOf(e) {
				if (!(this instanceof Be) || !(e instanceof Be)) return !1;
				var t = this.$$.ptrType.registeredClass, n = this.$$.ptr;
				e.$$ = e.$$;
				for (var r = e.$$.ptrType.registeredClass, i = e.$$.ptr; t.baseClass;) n = t.upcast(n), t = t.baseClass;
				for (; r.baseClass;) i = r.upcast(i), r = r.baseClass;
				return t === r && n === i;
			},
			clone() {
				if (this.$$.ptr || ze(this), this.$$.preservePointerOnDelete) return this.$$.count.value += 1, this;
				var e = G(Object.create(Object.getPrototypeOf(this), { $$: { value: Re(this.$$) } }));
				return e.$$.count.value += 1, e.$$.deleteScheduled = !1, e;
			},
			delete() {
				this.$$.ptr || ze(this), this.$$.deleteScheduled && !this.$$.preservePointerOnDelete && B("Object already scheduled for deletion"), Pe(this), Ie(this.$$), this.$$.preservePointerOnDelete || (this.$$.smartPtr = void 0, this.$$.ptr = void 0);
			},
			isDeleted() {
				return !this.$$.ptr;
			},
			deleteLater() {
				return this.$$.ptr || ze(this), this.$$.deleteScheduled && !this.$$.preservePointerOnDelete && B("Object already scheduled for deletion"), Le.push(this), Le.length, this.$$.deleteScheduled = !0, this;
			}
		});
		let t = Symbol.dispose;
		t && (e[t] = e.delete);
	})(), Object.assign(tt.prototype, {
		getPointee(e) {
			return this.rawGetPointee && (e = this.rawGetPointee(e)), e;
		},
		destructor(e) {
			var t, n;
			(t = (n = this).rawDestructor) == null || t.call(n, e);
		},
		readValueFromPointer: F,
		fromWireType: $e
	}), r.noExitRuntime && (C = r.noExitRuntime), r.print && (p = r.print), r.printErr && (m = r.printErr), r.wasmBinary && (h = r.wasmBinary), r.arguments && r.arguments, r.thisProgram && (o = r.thisProgram);
	var Q = r.preInit;
	if (Q) for (typeof Q == "function" && (r.preInit = Q = [Q]); Q.length > 0;) Q.shift()();
	var mn, hn, gn, _n, vn, $, yn, bn, xn, Sn, Cn, wn, Tn, En, Dn, On;
	function kn(e) {
		mn = e.Ea, hn = r._free = e.Fa, gn = r._malloc = e.Ga, _n = e.Ha, vn = e.Ja, $ = e.Ka, yn = e.La, bn = e.Ma, xn = e.Na, Sn = e.Oa, Cn = e.Pa, wn = e.Qa, Tn = e.Ra, En = rt.iiij = e.Sa, rt.jiji = e.Ta, Dn = e.Ca, On = e.Ia;
	}
	var An = {
		ka: (e, t) => D(e)(t),
		t: (e) => {
			var t = new k(e);
			return t.get_caught() || (t.set_caught(!0), j--), t.set_rethrown(!1), A.push(t), _n(e);
		},
		F: () => {
			$(0, 0);
			var e = A.pop();
			Cn(e.excPtr), M = null;
		},
		a: () => ve([]),
		i: (e) => ve([e]),
		m: (e, t) => ve([e, t]),
		ta: () => {
			A.length || ae("no exception to throw");
			var e = A[A.length - 1], t = e.excPtr;
			e.set_rethrown(!0), e.set_caught(!1), j++, wn(t), t = M = new y(t), ye(t);
		},
		s: (e, t, n) => {
			new k(e).init(t, n), wn(e), e = M = new y(e), j++, ye(e);
		},
		e: (e) => {
			e = M == null ? M = new y(e) : M, be(e);
		},
		U: function(e, t, n) {
			return 0;
		},
		ra: function(e, t, n) {
			return 0;
		},
		oa: () => {},
		sa: function(e, t, n, r) {},
		ja: () => {},
		na: () => ae(""),
		$: (e) => {
			var t = I[e];
			delete I[e];
			let n = t.rawConstructor, r = t.rawDestructor, i = t.valueSize, a = t.isTrivial, o = t.fields;
			var s = o.map((e) => e.getterReturnTypeID).concat(o.map((e) => e.setterArgumentTypeID));
			U([e], s, (e) => {
				var s = {};
				for (var c of o.entries()) {
					let t = ge(c, 2), n = t[0], r = t[1], i = e[n], a = e[n + o.length], u = r.getter, d = r.getterContext, f = r.setter, p = r.setterContext;
					var l = !a.usesDestructor && !a.argStackAlloc ? (e, t) => f(p, e, a.toWireType(null, t)) : (e, t) => {
						var n = [];
						f(p, e, a.toWireType(n, t)), Ee(n);
					};
					s[r.fieldName] = {
						read: (e) => i.fromWireType(u(d, e)),
						write: l,
						optional: i.optional
					};
				}
				return [{
					name: t.name,
					fromWireType: (e) => {
						var t = {};
						for (var n in s) t[n] = s[n].read(e);
						return r(e), t;
					},
					toWireType: (e, t) => {
						for (var o in s) if (!(o in t) && !s[o].optional) throw TypeError(`Missing field: "${o}"`);
						var c;
						for (o in a && !e ? (c = De(i), je(c, i)) : (c = n(), e && e.push(r, c)), s) s[o].write(c, t[o]);
						return c;
					},
					readValueFromPointer: F,
					usesDestructor: !a,
					argStackAlloc: a
				}];
			});
		},
		aa: () => {},
		wa: (e, t, n, r) => {
			t = W(t), H(e, {
				name: t,
				fromWireType: function(e) {
					return !!e;
				},
				toWireType: function(e, t) {
					return t ? n : r;
				},
				readValueFromPointer: function(e) {
					return this.fromWireType(P[e]);
				}
			});
		},
		Ba: (e, t, n, r, i, a, o, s, c, l, u, d, f) => {
			u = W(u), a = J(i, a), s && (s = J(o, s)), l && (l = J(c, l)), f = J(d, f);
			var p = ut(u);
			lt(p, function() {
				mt(`Cannot construct ${u} due to unbound types`, [r]);
			}), U([
				e,
				t,
				n
			], r ? [r] : [], (t) => {
				t = t[0];
				var n, i;
				r ? (n = t.registeredClass, i = n.instancePrototype) : i = Be.prototype;
				var o = nt(u, function() {
					var e = [...arguments];
					if (Object.getPrototypeOf(this) !== c) throw new z(`Use 'new' to construct ${u}`);
					if (d.constructor_body === void 0) throw new z(`${u} has no accessible constructor`);
					var t = d.constructor_body[e.length];
					if (t === void 0) throw new z(`Tried to invoke ctor of ${u} with invalid number of parameters (${e.length}) - expected (${Object.keys(d.constructor_body).toString()}) parameters instead!`);
					return t.apply(this, e);
				}), c = Object.create(i, { constructor: { value: o } });
				o.prototype = c;
				var d = new Ve(u, o, c, f, n, a, s, l);
				if (d.baseClass) {
					var m;
					(m = d.baseClass).__derivedClasses != null || (m.__derivedClasses = []), d.baseClass.__derivedClasses.push(d);
				}
				var h = new tt(u, d, !0, !1, !1), g = new tt(u + "*", d, !1, !1, !1), _ = new tt(u + " const*", d, !1, !0, !1);
				return Qe[e] = {
					pointerType: g,
					constPointerType: _
				}, dt(p, o), [
					h,
					g,
					_
				];
			});
		},
		Aa: (e, t, n, r, i, a) => {
			var o = yt(t, n);
			i = J(r, i), U([], [e], (e) => {
				e = e[0];
				var n = `constructor ${e.name}`;
				if (e.registeredClass.constructor_body === void 0 && (e.registeredClass.constructor_body = []), e.registeredClass.constructor_body[t - 1] !== void 0) throw new z(`Cannot register multiple constructors with identical number of parameters (${t - 1}) for class '${e.name}'! Overload resolution is currently only performed using the parameter count, not actual type info!`);
				return e.registeredClass.constructor_body[t - 1] = () => {
					mt(`Cannot construct ${e.name} due to unbound types`, o);
				}, U([], o, (r) => (r.splice(1, 0, null), e.registeredClass.constructor_body[t - 1] = vt(n, r, null, i, a), [])), [];
			});
		},
		H: (e, t, n, r, i, a, o, s, c) => {
			var l = yt(n, r);
			t = W(t), t = bt(t), a = J(i, a), U([], [e], (e) => {
				e = e[0];
				var r = `${e.name}.${t}`;
				t.startsWith("@@") && (t = Symbol[t.substring(2)]), s && e.registeredClass.pureVirtualFunctions.push(t);
				function i() {
					mt(`Cannot call ${r} due to unbound types`, l);
				}
				var u = e.registeredClass.instancePrototype, d = u[t];
				return d === void 0 || d.overloadTable === void 0 && d.className !== e.name && d.argCount === n - 2 ? (i.argCount = n - 2, i.className = e.name, u[t] = i) : (st(u, t, r), u[t].overloadTable[n - 2] = i), U([], l, (i) => {
					var s = vt(r, i, e, a, o, c);
					return u[t].overloadTable === void 0 ? (s.argCount = n - 2, u[t] = s) : u[t].overloadTable[n - 2] = s, [];
				}), [];
			});
		},
		ua: (e) => H(e, Ct),
		V: (e, t, n) => {
			t = W(t), H(e, {
				name: t,
				fromWireType: (e) => e,
				toWireType: (e, t) => t,
				readValueFromPointer: Et(t, n)
			});
		},
		M: (e, t, n, r, i, a, o) => {
			var s = yt(t, n);
			e = W(e), e = bt(e), i = J(r, i), lt(e, function() {
				mt(`Cannot call ${e} due to unbound types`, s);
			}, t - 1), U([], s, (n) => {
				var r = [n[0], null].concat(n.slice(1));
				return dt(e, vt(e, r, null, i, a, o), t - 1), [];
			});
		},
		y: (e, t, n, r, i) => {
			t = W(t);
			let a = r === 0, o = (e) => e;
			if (a) {
				var s = 32 - 8 * n;
				o = (e) => e << s >>> s, i = o(i);
			}
			H(e, {
				name: t,
				fromWireType: o,
				toWireType: (e, t) => t,
				readValueFromPointer: kt(t, n, r !== 0)
			});
		},
		ya: (e, t, n, r) => {
			n = W(n), r = W(r), U([], [e, t], (e) => (At(e[0].registeredClass.instancePrototype, n, r), []));
		},
		u: (e, t, n) => {
			var r = [
				Int8Array,
				Uint8Array,
				Int16Array,
				Uint16Array,
				Int32Array,
				Uint32Array,
				Float32Array,
				Float64Array,
				Uint8ClampedArray
			][t];
			function i(e) {
				var t = O[e >> 2], n = O[e + 4 >> 2];
				return new r(x.buffer, n, t);
			}
			n = W(n), H(e, {
				name: n,
				fromWireType: i,
				readValueFromPointer: i
			}, { ignoreDuplicateRegistrations: !0 });
		},
		Y: (e) => {
			H(e, jt);
		},
		va: (e, t) => {
			t = W(t), H(e, {
				name: t,
				fromWireType(e) {
					var t = O[e >> 2], n = Te(e + 4, t, !0);
					return hn(e), n;
				},
				toWireType(e, t) {
					t instanceof ArrayBuffer && (t = new Uint8Array(t));
					var n, r = typeof t == "string";
					r || ArrayBuffer.isView(t) && t.BYTES_PER_ELEMENT == 1 || B("Cannot pass non-string to std::string"), n = r ? Mt(t) : t.length;
					var i = gn(4 + n + 1), a = i + 4;
					return O[i >> 2] = n, r ? Pt(t, a, n + 1) : P.set(t, a), i;
				},
				readValueFromPointer: F
			});
		},
		O: (e, t, n) => {
			n = W(n);
			var r, i, a;
			t === 2 ? (r = It, i = Bt, a = Rt) : (r = Lt, i = Vt, a = zt), H(e, {
				name: n,
				fromWireType: (e) => {
					var n = O[e >> 2], i = r(e + 4, n * t, !0);
					return hn(e), i;
				},
				toWireType: (e, r) => {
					typeof r != "string" && B(`Cannot pass non-string to C++ string type ${n}`);
					var o = a(r), s = gn(4 + o + t);
					return O[s >> 2] = o / t, i(r, s + 4, o + t), s;
				},
				readValueFromPointer: F
			});
		},
		D: (e, t, n, r, i, a, o, s) => {
			I[e] = {
				name: W(t),
				rawConstructor: J(n, r),
				rawDestructor: J(i, a),
				valueSize: o,
				isTrivial: !!s,
				fields: []
			};
		},
		da: (e, t, n, r, i, a, o, s, c, l) => {
			I[e].fields.push({
				fieldName: W(t),
				getterReturnTypeID: n,
				getter: J(r, i),
				getterContext: a,
				setterArgumentTypeID: o,
				setter: J(s, c),
				setterContext: l
			});
		},
		xa: (e, t) => {
			t = W(t), H(e, {
				isVoid: !0,
				name: t,
				fromWireType: () => {},
				toWireType: () => {}
			});
		},
		ma: () => {
			C = !1, Ht = 0;
		},
		X: (e, t, n) => {
			var r = _e(Jt(e, t)), i = r[0], a = r.slice(1), o = a.map((e) => e == Ct ? Yt : e.readValueFromPointer.bind(e));
			e--;
			var s = (0, Kt[`${n}${i.isVoid ? "f" : "t"}${e}`])(...i.isVoid ? o : [i.toWireType.bind(i), ...o]);
			return Wt(nt(`methodCaller<(${a.map((e) => e.name)}) => ${i.name}>`, s));
		},
		qa: St,
		E: (e) => e ? (e = Zt(e), q.toHandle(globalThis[e])) : q.toHandle(globalThis),
		R: (e) => {
			e > 9 && (K[e + 1] += 1);
		},
		W: (e, t, n, r, i) => Ut[e](t, n, r, i),
		za: (e) => {
			Ee(q.toValue(e)), St(e);
		},
		fa: (e, t) => {
			if (X.has(e) && (clearTimeout(X.get(e)), X.delete(e)), !t) return 0;
			var n = setTimeout(() => {
				X.delete(e), nn(vn, e, rn());
			}, t);
			return X.set(e, n), 0;
		},
		ia: (e) => {
			var t = P.length;
			e >>>= 0;
			var n = on();
			if (e > n) return !1;
			for (var r = 1; r <= 4; r *= 2) {
				var i = t * (1 + .2 / r);
				if (i = Math.min(i, e + 0x6000000), sn(Math.min(n, an(Math.max(e, i), 65536)))) return !0;
			}
			return !1;
		},
		ga: (e, t) => {
			var n = 0, r = 0;
			for (var i of Z()) {
				var a = t + n;
				O[e + r >> 2] = a, n += Pt(i, a, 1 / 0) + 1, r += 4;
			}
			return 0;
		},
		ha: (e, t) => {
			var n = Z();
			O[e >> 2] = n.length;
			var r = 0;
			for (var i of n) r += Mt(i) + 1;
			return O[t >> 2] = r, 0;
		},
		S: () => 52,
		pa: () => 52,
		_: function(e, t, n) {
			return un(t, n), 70;
		},
		T: (e, t, n, r) => {
			for (var i = 0, a = 0; a < n; a++) {
				var o = O[t >> 2], s = O[t + 4 >> 2];
				t += 8;
				for (var c = 0; c < s; c++) fn(e, P[o + c]);
				i += s;
			}
			return O[r >> 2] = i, 0;
		},
		ea: function(e, t, n) {
			var r = T();
			try {
				return D(e)(t, n);
			} catch (e) {
				if (w(r), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		K: function(e, t, n, r, i) {
			var a = T();
			try {
				return D(e)(t, n, r, i);
			} catch (e) {
				if (w(a), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		Q: function(e, t, n, r) {
			var i = T();
			try {
				return D(e)(t, n, r);
			} catch (e) {
				if (w(i), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		A: function(e, t, n, r, i, a) {
			var o = T();
			try {
				return D(e)(t, n, r, i, a);
			} catch (e) {
				if (w(o), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		b: function(e, t) {
			var n = T();
			try {
				return D(e)(t);
			} catch (e) {
				if (w(n), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		C: function(e, t, n, r) {
			var i = T();
			try {
				return D(e)(t, n, r);
			} catch (e) {
				if (w(i), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		h: function(e, t, n) {
			var r = T();
			try {
				return D(e)(t, n);
			} catch (e) {
				if (w(r), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		G: function(e, t, n, r, i) {
			var a = T();
			try {
				return D(e)(t, n, r, i);
			} catch (e) {
				if (w(a), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		g: function(e, t, n, r) {
			var i = T();
			try {
				return D(e)(t, n, r);
			} catch (e) {
				if (w(i), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		l: function(e, t, n, r, i) {
			var a = T();
			try {
				return D(e)(t, n, r, i);
			} catch (e) {
				if (w(a), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		n: function(e, t, n, r, i, a) {
			var o = T();
			try {
				return D(e)(t, n, r, i, a);
			} catch (e) {
				if (w(o), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		N: function(e, t, n, r, i, a, o) {
			var s = T();
			try {
				return D(e)(t, n, r, i, a, o);
			} catch (e) {
				if (w(s), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		L: function(e, t, n, r, i, a, o) {
			var s = T();
			try {
				return D(e)(t, n, r, i, a, o);
			} catch (e) {
				if (w(s), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		z: function(e, t, n, r, i, a, o, s) {
			var c = T();
			try {
				return D(e)(t, n, r, i, a, o, s);
			} catch (e) {
				if (w(c), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		B: function(e, t, n, r, i, a, o, s, c) {
			var l = T();
			try {
				return D(e)(t, n, r, i, a, o, s, c);
			} catch (e) {
				if (w(l), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		Z: function(e, t, n, r, i) {
			var a = T();
			try {
				return En(e, t, n, r, i);
			} catch (e) {
				if (w(a), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		c: function(e) {
			var t = T();
			try {
				D(e)();
			} catch (e) {
				if (w(t), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		j: function(e, t) {
			var n = T();
			try {
				D(e)(t);
			} catch (e) {
				if (w(n), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		ba: function(e, t, n) {
			var r = T();
			try {
				D(e)(t, n);
			} catch (e) {
				if (w(r), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		d: function(e, t, n) {
			var r = T();
			try {
				D(e)(t, n);
			} catch (e) {
				if (w(r), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		P: function(e, t, n, r, i, a, o, s, c) {
			var l = T();
			try {
				D(e)(t, n, r, i, a, o, s, c);
			} catch (e) {
				if (w(l), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		I: function(e, t, n, r, i) {
			var a = T();
			try {
				D(e)(t, n, r, i);
			} catch (e) {
				if (w(a), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		f: function(e, t, n, r) {
			var i = T();
			try {
				D(e)(t, n, r);
			} catch (e) {
				if (w(i), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		J: function(e, t, n, r, i, a, o) {
			var s = T();
			try {
				D(e)(t, n, r, i, a, o);
			} catch (e) {
				if (w(s), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		k: function(e, t, n, r, i) {
			var a = T();
			try {
				D(e)(t, n, r, i);
			} catch (e) {
				if (w(a), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		ca: function(e, t, n, r, i, a, o, s) {
			var c = T();
			try {
				D(e)(t, n, r, i, a, o, s);
			} catch (e) {
				if (w(c), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		o: function(e, t, n, r, i, a) {
			var o = T();
			try {
				D(e)(t, n, r, i, a);
			} catch (e) {
				if (w(o), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		r: function(e, t, n, r, i, a, o) {
			var s = T();
			try {
				D(e)(t, n, r, i, a, o);
			} catch (e) {
				if (w(s), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		x: function(e, t, n, r, i, a, o, s) {
			var c = T();
			try {
				D(e)(t, n, r, i, a, o, s);
			} catch (e) {
				if (w(c), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		q: function(e, t, n, r, i, a, o, s, c) {
			var l = T();
			try {
				D(e)(t, n, r, i, a, o, s, c);
			} catch (e) {
				if (w(l), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		v: function(e, t, n, r, i, a, o, s, c, l) {
			var u = T();
			try {
				D(e)(t, n, r, i, a, o, s, c, l);
			} catch (e) {
				if (w(u), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		p: function(e, t, n, r, i, a, o, s, c, l, u) {
			var d = T();
			try {
				D(e)(t, n, r, i, a, o, s, c, l, u);
			} catch (e) {
				if (w(d), !(e instanceof v)) throw e;
				$(1, 0);
			}
		},
		w: (e) => e,
		la: en
	}, jn = await async function() {
		function e(e) {
			return jn = e.exports, kn(jn), te(), jn;
		}
		var t = de(), n = r.instantiateWasm;
		if (n) return new Promise((r) => {
			n(t, (t, n) => {
				r(e(t));
			});
		});
		b != null || (b = oe());
		var i = await ue(h, b, t);
		return i.module, e(i.instance);
	}();
	return await async function() {
		var e;
		ne();
		var t = r.setStatus;
		t && (t("Running..."), await new Promise((e) => setTimeout(e, 1)), setTimeout(t, 1, "")), g || (re(), (e = r.onRuntimeInitialized) == null || e.call(r), ie());
	}(), r;
}
// src/full/index.ts
function k(e) {
	return m(O, e);
}
function A() {
	return oe(O);
}
function j(e) {
	return k({
		overrides: e,
		equalityFn: Object.is,
		fireImmediately: !0
	});
}
function M(e) {
	k({
		overrides: e,
		equalityFn: Object.is,
		fireImmediately: !1
	});
}
async function N(e, t) {
	return le(O, e, t);
}
async function ve(e, t) {
	return N(e, t);
}
async function ye(e, t) {
	return N(e, t);
}
async function be(e, t) {
	return g(O, e, t);
}
var P = "b1215b88eeb3959f694d88b3f294e1b1e2328caa01045dbd5800729870154715";
export { me as BARCODE_FORMATS, h as BARCODE_HRI_LABELS, pe as BARCODE_META_FORMATS, d as BARCODE_SYMBOLOGIES, p as BINARIZERS, ee as CHARACTER_SETS, se as CONTENT_TYPES, t as CREATABLE_BARCODE_FORMATS, _ as EAN_ADD_ON_SYMBOLS, x as GS1_BARCODE_FORMATS, f as INDUSTRIAL_BARCODE_FORMATS, r as LINEAR_BARCODE_FORMATS, n as MATRIX_BARCODE_FORMATS, l as READABLE_BARCODE_FORMATS, re as RETAIL_BARCODE_FORMATS, ie as TEXT_MODES, ce as ZXING_CPP_COMMIT, P as ZXING_WASM_SHA256, te as ZXING_WASM_VERSION, e as barcodeFormats, fe as binarizers, y as characterSets, ae as contentTypes, b as defaultReaderOptions, ue as defaultWriterOptions, v as eanAddOnSymbols, ne as encodeFormat, s as encodeFormats, c as formatToLabel, u as formatToSymbology, j as getZXingModule, i as linearBarcodeFormats, a as matrixBarcodeFormats, k as prepareZXingModule, A as purgeZXingModule, N as readBarcodes, ye as readBarcodesFromImageData, ve as readBarcodesFromImageFile, M as setZXingModuleOverrides, o as symbologyToFormats, de as textModes, be as writeBarcode };
