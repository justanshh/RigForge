// RigForge Native - a small native rigging panel for EffectCraft.
// Inspired by Duik (RxLaboratory); this is a new, independent implementation.
// GPLv3.
(function (thisObj) {

    var win = thisObj instanceof Panel ? thisObj : new Window('palette', 'RigForge Native', undefined, { resizeable: true });
    win.orientation = 'column';
    win.alignChildren = ['fill', 'top'];

    var statusText = win.add('statictext', undefined, 'Ready.');
    statusText.alignment = ['fill', 'top'];

    function status(msg) {
        try { statusText.text = String(msg); } catch (e) {}
        try { win.layout.layout(true); } catch (e) {}
        try { $.writeln('[RigForge Native] ' + msg); } catch (e) {}
    }

    function getComp() {
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) throw new Error('Open a composition first.');
        return comp;
    }

    function selectedLayers() {
        var comp = getComp();
        var layers = comp.selectedLayers;
        if (!layers || layers.length === 0) throw new Error('Select at least one layer.');
        var arr = [];
        for (var i = 0; i < layers.length; i++) arr.push(layers[i]);
        return arr;
    }

    function selectedProps() {
        var comp = getComp();
        var props = comp.selectedProperties;
        if (!props || props.length === 0) throw new Error('Select at least one property.');
        var arr = [];
        for (var i = 0; i < props.length; i++) arr.push(props[i]);
        return arr;
    }

    function posOf(layer) {
        var v = layer.transform.position.value;
        return [v[0], v[1], v.length > 2 ? v[2] : 0];
    }

    // Parent while keeping the child visually in place.
    function parentKeepPosition(child, parent) {
        var cp = posOf(child);
        var pp = posOf(parent);
        child.parent = parent;
        var np = [cp[0] - pp[0], cp[1] - pp[1]];
        if (cp.length > 2 && child.transform.position.value.length > 2) np.push(cp[2] - pp[2]);
        child.transform.position.setValue(np);
    }

    function group(label) {
        var g = win.add('panel', undefined, label);
        g.orientation = 'column';
        g.alignChildren = ['fill', 'top'];
        g.margins = 8;
        return g;
    }

    function button(parent, label, tooltip, fn) {
        var b = parent.add('button', undefined, label);
        b.helpTip = tooltip;
        b.onClick = function () {
            var grouped = false;
            try {
                app.beginUndoGroup(label);
                grouped = true;
                var r = fn();
                status(r || (label + ' done.'));
            } catch (e) {
                status(label + ' failed: ' + (e.message || e));
            }
            if (grouped) { try { app.endUndoGroup(); } catch (e2) {} }
        };
        return b;
    }

    // ---- Controllers ----
    var g1 = group('Controllers');

    button(g1, 'Create Controller', 'Create a controller null and parent the selected layers to it.', function () {
        var comp = getComp();
        var layers = comp.selectedLayers;
        var ctrl = comp.layers.addNull();
        ctrl.name = 'Controller';
        try { ctrl.moveToBeginning(); } catch (e) {}
        var n = 0;
        for (var i = 0; i < layers.length; i++) {
            if (layers[i] === ctrl) continue;
            parentKeepPosition(layers[i], ctrl);
            n++;
        }
        return 'Controller created, ' + n + ' layer(s) parented.';
    });

    button(g1, 'Bone from Layer', 'Create a bone null at the selected layer position and parent the layer to it.', function () {
        var layers = selectedLayers();
        var l = layers[0];
        var comp = getComp();
        var bone = comp.layers.addNull();
        bone.name = 'Bone';
        bone.transform.position.setValue(posOf(l));
        try { bone.moveToBeginning(); } catch (e) {}
        parentKeepPosition(l, bone);
        return 'Bone created for "' + l.name + '".';
    });

    button(g1, 'Parent to Null', 'Create a null at the first selected layer and parent all selected layers to it.', function () {
        var layers = selectedLayers();
        var comp = getComp();
        var nullLayer = comp.layers.addNull();
        nullLayer.name = 'Parent';
        nullLayer.transform.position.setValue(posOf(layers[0]));
        try { nullLayer.moveToBeginning(); } catch (e) {}
        for (var i = 0; i < layers.length; i++) parentKeepPosition(layers[i], nullLayer);
        return layers.length + ' layer(s) parented to a null.';
    });

    button(g1, 'Auto-Parent', 'Parent each selected layer to the previous one, sorted by X position.', function () {
        var arr = selectedLayers();
        arr.sort(function (a, b) { return posOf(a)[0] - posOf(b)[0]; });
        for (var j = arr.length - 1; j >= 1; j--) parentKeepPosition(arr[j], arr[j - 1]);
        return (arr.length - 1) + ' layer(s) parented.';
    });

    button(g1, 'Unparent', 'Remove the parent of the selected layers.', function () {
        var layers = selectedLayers();
        for (var i = 0; i < layers.length; i++) {
            if (!layers[i].parent) continue;
            var cp = posOf(layers[i]);
            layers[i].parent = null;
            layers[i].transform.position.setValue([cp[0], cp[1]]);
        }
        return 'Parents removed.';
    });

    // ---- Layers ----
    var g2 = group('Layers');

    button(g2, 'Add Null', 'Create a null object.', function () {
        var comp = getComp();
        var n = comp.layers.addNull();
        n.name = 'Null';
        return 'Null created.';
    });

    button(g2, 'Duplicate Layer', 'Duplicate the selected layers.', function () {
        var layers = selectedLayers();
        for (var i = 0; i < layers.length; i++) layers[i].duplicate();
        return layers.length + ' layer(s) duplicated.';
    });

    button(g2, 'Move Anchor to Center', 'Move the anchor point to the center of the layer bounds, keeping it in place.', function () {
        var layers = selectedLayers();
        var comp = getComp();
        for (var i = 0; i < layers.length; i++) {
            var l = layers[i];
            var r = l.sourceRectAtTime(comp.time, false);
            var oldA = l.transform.anchorPoint.value;
            var newA = [r.left + r.width / 2, r.top + r.height / 2];
            if (oldA.length > 2) newA.push(oldA[2]);
            var p = l.transform.position.value;
            l.transform.anchorPoint.setValue(newA);
            var np = [p[0] + (newA[0] - oldA[0]), p[1] + (newA[1] - oldA[1])];
            if (p.length > 2) np.push(p[2]);
            l.transform.position.setValue(np);
        }
        return 'Anchor point moved on ' + layers.length + ' layer(s).';
    });

    // ---- Transform ----
    var g3 = group('Transform');

    button(g3, 'Reset Transform', 'Reset rotation and scale of the selected layers.', function () {
        var layers = selectedLayers();
        for (var i = 0; i < layers.length; i++) {
            try { layers[i].transform.rotation.setValue(0); } catch (e) {}
            try { layers[i].transform.scale.setValue([100, 100]); } catch (e) {}
        }
        return layers.length + ' layer(s) reset.';
    });

    // ---- Expressions ----
    var g4 = group('Expressions');

    function addExpression(code) {
        var props = selectedProps();
        var n = 0;
        for (var i = 0; i < props.length; i++) {
            var p = props[i];
            if (p.canSetExpression === false) continue;
            var e = p.expression ? p.expression + '\n' : '';
            p.expression = e + code;
            p.expressionEnabled = true;
            n++;
        }
        return n;
    }

    button(g4, 'Wiggle', 'Add a wiggle expression to the selected properties.', function () {
        var n = addExpression('wiggle(2, 30)');
        return 'Wiggle added to ' + n + ' property(ies).';
    });

    button(g4, 'Spring', 'Add a spring expression to the selected properties (animate first, then add).', function () {
        var code = [
            'var n = 0;',
            'if (numKeys > 0) { n = nearestKey(time).index; if (key(n).time > time) n--; }',
            'if (n > 0) {',
            '    var t = time - key(n).time;',
            '    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);',
            '    value + v * 0.08 * Math.sin(2 * Math.PI * t * 2) / Math.exp(4 * t);',
            '} else value'
        ].join('\n');
        var n = addExpression(code);
        return 'Spring added to ' + n + ' property(ies).';
    });

    button(g4, 'Loop', 'Add a loopOut cycle expression to the selected properties.', function () {
        var n = addExpression("loopOut('cycle')");
        return 'Loop added to ' + n + ' property(ies).';
    });

    button(g4, 'Remove Expressions', 'Remove expressions from the selected properties.', function () {
        var props = selectedProps();
        for (var i = 0; i < props.length; i++) {
            try { props[i].expression = ''; } catch (e) {}
        }
        return 'Expressions removed.';
    });

    button(g4, 'Bake', 'Convert expressions on the selected properties into keyframes.', function () {
        var comp = getComp();
        var props = selectedProps();
        var oldTime = comp.time;
        var start = comp.displayStartTime;
        var dur = comp.duration;
        var step = comp.frameDuration;
        var baked = 0;
        for (var i = 0; i < props.length; i++) {
            var p = props[i];
            if (!p.expressionEnabled) continue;
            var times = [], values = [];
            var t = start;
            while (t <= start + dur) {
                comp.time = t;
                times.push(t);
                values.push(p.value);
                t += step;
            }
            p.expression = '';
            if (p.canVaryOverTime !== false && times.length > 1) p.setValuesAtTimes(times, values);
            baked++;
        }
        comp.time = oldTime;
        return 'Baked ' + baked + ' property(ies).';
    });

    // ---- Animation ----
    var g5 = group('Animation');
    var clipboard = [];

    button(g5, 'Copy Animation', 'Copy the keyframes of the selected properties.', function () {
        var props = selectedProps();
        clipboard = [];
        for (var i = 0; i < props.length; i++) {
            var p = props[i];
            var keys = [];
            for (var k = 1; k <= p.numKeys; k++) keys.push({ t: p.keyTime(k), v: p.keyValue(k) });
            clipboard.push(keys);
        }
        return 'Copied ' + clipboard.length + ' property(ies).';
    });

    button(g5, 'Paste Animation', 'Paste the copied keyframes to the selected properties.', function () {
        if (clipboard.length === 0) throw new Error('Nothing copied.');
        var props = selectedProps();
        var n = Math.min(props.length, clipboard.length);
        for (var i = 0; i < n; i++) {
            var keys = clipboard[i];
            for (var k = 0; k < keys.length; k++) props[i].setValueAtTime(keys[k].t, keys[k].v);
        }
        return 'Pasted to ' + n + ' property(ies).';
    });

    // ---- IK ----
    var g6 = group('IK');
    var IK_MARK = '// RigForge IK';
    var IK_GOAL_PREFIX = 'IK Goal';
    var RAD2DEG = 180 / Math.PI;
    var DEG2RAD = Math.PI / 180;

    // ---- IK SOLVER (pure) ----
    function rfSolveTwoBoneIK(goal, root, joint, L1, L2, restUpper, restLower) {
        // 2D two-bone IK. goal/root/joint are [x, y] points in the same space.
        // L1/L2 are bone lengths; restUpper/restLower are AE rotation values (degrees).
        // Returns rotations in degrees plus the solved elbow and lower-bone direction.
        var rx = root[0], ry = root[1];
        var dx = goal[0] - rx, dy = goal[1] - ry;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (!(d > 0.000001)) d = 0.000001;
        if (!(L1 > 0.000001)) L1 = 0.000001;
        var dmax = L1 + L2;
        var dmin = Math.abs(L1 - L2);
        var dc = d;
        var clamped = false;
        if (dc > dmax) { dc = dmax; clamped = true; }
        if (dc < dmin) { dc = dmin; clamped = true; }
        var phi = Math.atan2(dy, dx);
        var ca = (L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc);
        if (ca > 1) ca = 1;
        if (ca < -1) ca = -1;
        var alpha = Math.acos(ca);
        var jx = joint[0] - rx, jy = joint[1] - ry;
        var cross = (goal[0] - rx) * jy - (goal[1] - ry) * jx;
        var sign = cross >= 0 ? 1 : -1;
        var elbowAng = phi + sign * alpha;
        var restElbowAng = Math.atan2(jy, jx);
        var uRad = restUpper * (Math.PI / 180) + (elbowAng - restElbowAng);
        var ex = rx + L1 * Math.cos(elbowAng);
        var ey = ry + L1 * Math.sin(elbowAng);
        var restLowerWorld = Math.atan2(goal[1] - joint[1], goal[0] - joint[0]);
        var lx = goal[0] - ex, ly = goal[1] - ey;
        var lowerWorld = Math.atan2(ly, lx);
        if (!(Math.sqrt(lx * lx + ly * ly) > 0.000001)) lowerWorld = elbowAng;
        var vOffset = restLower - (restLowerWorld - restUpper * (Math.PI / 180)) * (180 / Math.PI);
        var vDeg = (lowerWorld - uRad) * (180 / Math.PI) + vOffset;
        return {
            upper: uRad * (180 / Math.PI),
            lower: vDeg,
            elbow: [ex, ey],
            lowerWorld: lowerWorld,
            distance: d,
            clamped: clamped
        };
    }

    function rfSolveOneBoneIK(anchor, goal, parentRot, rest, restWorld, parentRot0) {
        // 2D one-bone IK. anchor/goal are [x, y] in comp space.
        // parentRot is the live parent world rotation, restWorld/parentRot0 are
        // the values captured at setup. rest is the AE rotation value (degrees).
        var dx = goal[0] - anchor[0], dy = goal[1] - anchor[1];
        var target = Math.atan2(dy, dx);
        if (!(Math.sqrt(dx * dx + dy * dy) > 0.000001)) target = restWorld;
        var u = rest + ((target - parentRot) - (restWorld - parentRot0)) * (180 / Math.PI);
        return { rotation: u, target: target };
    }
    // ---- END IK SOLVER ----

    function dist2(a, b) {
        var dx = a[0] - b[0], dy = a[1] - b[1];
        return Math.sqrt(dx * dx + dy * dy);
    }

    function worldPos(layer) {
        try {
            var a = layer.transform.anchorPoint.value;
            var p = layer.toComp([a[0], a[1]]);
            return [p[0], p[1]];
        } catch (e) {
            var q = layer.transform.position.value;
            return [q[0], q[1]];
        }
    }

    function worldAngle(layer) {
        try {
            var a = layer.toComp([0, 0]);
            var b = layer.toComp([1, 0]);
            return Math.atan2(b[1] - a[1], b[0] - a[0]);
        } catch (e) {
            return 0;
        }
    }

    function setPos2(layer, p) {
        var cur = layer.transform.position.value;
        if (cur.length > 2) layer.transform.position.setValue([p[0], p[1], cur[2]]);
        else layer.transform.position.setValue([p[0], p[1]]);
    }

    function findLayerByName(comp, name) {
        for (var i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).name === name) return comp.layer(i);
        }
        return null;
    }

    function uniqueLayerName(comp, base) {
        var name = base;
        var n = 1;
        while (findLayerByName(comp, name)) {
            n++;
            name = base + ' ' + n;
        }
        return name;
    }

    function lowerLength(layer) {
        try {
            var comp = getComp();
            var r = layer.sourceRectAtTime(comp.time, false);
            var m = Math.max(r.width, r.height);
            if (m > 0) {
                var s = layer.transform.scale.value;
                return m * ((Math.abs(s[0]) + Math.abs(s[1])) / 200);
            }
        } catch (e) {}
        return 100;
    }

    function ikGoalFromExpr(ex) {
        var k = ex.indexOf('goal:"');
        if (k < 0) return '';
        var s = k + 6;
        var e = ex.indexOf('"', s);
        if (e < 0) return '';
        return ex.substring(s, e);
    }

    function ikSolveLines(pExpr, offExpr, L2, sign) {
        return [
            'var P = ' + pExpr + ';',
            'var off = ' + offExpr + ';',
            'var L1 = Math.sqrt(off[0]*off[0] + off[1]*off[1]);',
            'if (!(L1 > 0.000001)) L1 = 0.000001;',
            'var L2 = ' + L2 + ';',
            'var dx = G[0] - P[0];',
            'var dy = G[1] - P[1];',
            'var d = Math.sqrt(dx*dx + dy*dy);',
            'if (!(d > 0.000001)) d = 0.000001;',
            'var dmax = L1 + L2;',
            'var dmin = Math.abs(L1 - L2);',
            'var dc = d;',
            'if (dc > dmax) dc = dmax;',
            'if (dc < dmin) dc = dmin;',
            'var phi = Math.atan2(dy, dx);',
            'var ca = (L1*L1 + dc*dc - L2*L2) / (2 * L1 * dc);',
            'if (ca > 1) ca = 1;',
            'if (ca < -1) ca = -1;',
            'var alpha = Math.acos(ca);',
            'var elbowAng = phi + (' + sign + ') * alpha;'
        ];
    }

    function ikUpperExpr(goalName, lowerName, L2, restU, restElbow, sign) {
        var lines = [
            IK_MARK + ' goal:"' + goalName + '"',
            'var g = thisComp.layer("' + goalName + '");',
            'var G = g.transform.position;'
        ];
        lines = lines.concat(ikSolveLines('thisLayer.transform.position', 'thisComp.layer("' + lowerName + '").transform.position', L2, sign));
        lines.push('var u = ' + restU + ' + (elbowAng - (' + restElbow + ')) * ' + RAD2DEG + ';');
        lines.push('u;');
        return lines.join('\n');
    }

    function ikLowerExpr(goalName, L2, restU, restElbow, sign, vOffset) {
        var lines = [
            IK_MARK + ' goal:"' + goalName + '"',
            'var g = thisComp.layer("' + goalName + '");',
            'var G = g.transform.position;'
        ];
        lines = lines.concat(ikSolveLines('thisLayer.parent.transform.position', 'thisLayer.transform.position', L2, sign));
        lines.push('var E = [P[0] + L1 * Math.cos(elbowAng), P[1] + L1 * Math.sin(elbowAng)];');
        lines.push('var u = ' + restU + ' + (elbowAng - (' + restElbow + ')) * ' + RAD2DEG + ';');
        lines.push('var ur = u * ' + DEG2RAD + ';');
        lines.push('var lx = G[0] - E[0];');
        lines.push('var ly = G[1] - E[1];');
        lines.push('var lw = Math.atan2(ly, lx);');
        lines.push('if (!(Math.sqrt(lx*lx + ly*ly) > 0.000001)) lw = elbowAng;');
        lines.push('var v = (lw - ur) * ' + RAD2DEG + ' + (' + vOffset + ');');
        lines.push('v;');
        return lines.join('\n');
    }

    function parentKeepWorld(child, parent) {
        var wp = worldPos(child);
        child.parent = parent;
        var lp = parent.fromComp(wp);
        var cur = child.transform.position.value;
        var np = [lp[0], lp[1]];
        if (cur.length > 2) np.push(cur[2]);
        child.transform.position.setValue(np);
    }

    function unparentKeep(layer) {
        var wp = worldPos(layer);
        layer.parent = null;
        setPos2(layer, wp);
    }

    function layerDepth(layer) {
        var d = 0;
        var p = layer.parent;
        while (p) { d++; p = p.parent; }
        return d;
    }

    function nextBoneNumber(comp) {
        var max = 0;
        for (var i = 1; i <= comp.numLayers; i++) {
            var m = /^Bone (\d+)$/.exec(comp.layer(i).name);
            if (m) {
                var n = parseInt(m[1], 10);
                if (n > max) max = n;
            }
        }
        return max + 1;
    }

    function ikOneExpr(goalName, rest, restWorld, parentRot0) {
        return [
            IK_MARK + ' goal:"' + goalName + '"',
            'var g = thisComp.layer("' + goalName + '");',
            'var G = g.transform.position;',
            'var A = thisLayer.transform.anchorPoint.value;',
            'var P = thisLayer.toComp([A[0], A[1]]);',
            'var dx = G[0] - P[0];',
            'var dy = G[1] - P[1];',
            'var target = Math.atan2(dy, dx);',
            'if (!(Math.sqrt(dx*dx + dy*dy) > 0.000001)) target = ' + restWorld + ';',
            'var pr = 0;',
            'if (thisLayer.parent) {',
            '    var o = thisLayer.parent.toComp([0, 0]);',
            '    var x = thisLayer.parent.toComp([1, 0]);',
            '    pr = Math.atan2(x[1] - o[1], x[0] - o[0]);',
            '}',
            'var u = ' + rest + ' + ((target - pr) - (' + restWorld + ' - ' + parentRot0 + ')) * ' + RAD2DEG + ';',
            'u;'
        ].join('\n');
    }

    button(g6, 'Two-bone IK', 'Two-bone IK from two selected layers (upper, then lower). Creates a goal and rotation expressions.', function () {
        var comp = getComp();
        var layers = selectedLayers();
        if (layers.length !== 2) throw new Error('Select exactly two layers: upper, then lower.');
        var upper = layers[0];
        var lower = layers[1];
        if (upper === lower) throw new Error('Select two different layers.');
        // If the selection is reversed (first is already a child of the second), swap.
        if (upper.parent === lower) {
            var tmp = upper;
            upper = lower;
            lower = tmp;
        }
        // Refuse to create a parenting cycle.
        var anc = upper.parent;
        while (anc) {
            if (anc === lower) throw new Error('"' + lower.name + '" is a parent of "' + upper.name + '"; cannot parent it under itself.');
            anc = anc.parent;
        }
        var upperRot = upper.transform.rotation;
        var lowerRot = lower.transform.rotation;
        if (upperRot.expression && upperRot.expression.indexOf(IK_MARK) < 0) throw new Error('Rotation of "' + upper.name + '" already has an expression.');
        if (lowerRot.expression && lowerRot.expression.indexOf(IK_MARK) < 0) throw new Error('Rotation of "' + lower.name + '" already has an expression.');

        if (lower.parent !== upper) {
            var wp = worldPos(lower);
            lower.parent = upper;
            var lp = upper.fromComp(wp);
            var cur = lower.transform.position.value;
            var np = [lp[0], lp[1]];
            if (cur.length > 2) np.push(cur[2]);
            lower.transform.position.setValue(np);
        }

        var endWorld = null;
        var L2world = 0;
        var lowerWorldPos = worldPos(lower);
        for (var i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).parent === lower) {
                endWorld = worldPos(comp.layer(i));
                L2world = dist2(lowerWorldPos, endWorld);
                break;
            }
        }
        var lowerWorld = worldAngle(lower);
        if (!endWorld) {
            L2world = lowerLength(lower);
            endWorld = [lowerWorldPos[0] + Math.cos(lowerWorld) * L2world, lowerWorldPos[1] + Math.sin(lowerWorld) * L2world];
        }

        var goalParent;
        if (upper.parent) {
            var gp = upper.parent.fromComp(endWorld);
            goalParent = [gp[0], gp[1]];
        } else {
            goalParent = [endWorld[0], endWorld[1]];
        }

        var goal = comp.layers.addNull();
        goal.name = uniqueLayerName(comp, IK_GOAL_PREFIX);
        try { goal.moveToBeginning(); } catch (e) {}
        if (upper.parent) goal.parent = upper.parent;
        setPos2(goal, goalParent);

        var p = upper.transform.position.value;
        var off = lower.transform.position.value;
        var restU = upperRot.value;
        var restV = lowerRot.value;
        var uRad0 = restU * DEG2RAD;
        var jx = p[0] + Math.cos(uRad0) * off[0] - Math.sin(uRad0) * off[1];
        var jy = p[1] + Math.sin(uRad0) * off[0] + Math.cos(uRad0) * off[1];
        var L1 = Math.sqrt(off[0] * off[0] + off[1] * off[1]);
        var L2 = dist2([jx, jy], goalParent);
        var restElbow = Math.atan2(jy - p[1], jx - p[0]);
        var restLowerWorld = Math.atan2(goalParent[1] - jy, goalParent[0] - jx);
        var cross = (goalParent[0] - p[0]) * (jy - p[1]) - (goalParent[1] - p[1]) * (jx - p[0]);
        var sign = cross >= 0 ? 1 : -1;
        var vOffset = restV - (restLowerWorld - restU * DEG2RAD) * RAD2DEG;

        upperRot.expression = ikUpperExpr(goal.name, lower.name, L2, restU, restElbow, sign);
        upperRot.expressionEnabled = true;
        lowerRot.expression = ikLowerExpr(goal.name, L2, restU, restElbow, sign, vOffset);
        lowerRot.expressionEnabled = true;
        return 'Two-bone IK: goal "' + goal.name + '" (L1 ' + L1.toFixed(1) + ', L2 ' + L2.toFixed(1) + ').';
    });

    button(g6, 'One-layer IK', 'Rotate one selected layer toward a goal null. Creates a goal and a rotation expression.', function () {
        var comp = getComp();
        var layers = selectedLayers();
        if (layers.length !== 1) throw new Error('Select exactly one layer.');
        var layer = layers[0];
        var rot = layer.transform.rotation;
        if (rot.expression && rot.expression.indexOf(IK_MARK) < 0) throw new Error('Rotation of "' + layer.name + '" already has an expression.');
        var P = worldPos(layer);
        var wa = worldAngle(layer);
        var len = lowerLength(layer);
        var end = [P[0] + Math.cos(wa) * len, P[1] + Math.sin(wa) * len];
        var goal = comp.layers.addNull();
        goal.name = uniqueLayerName(comp, IK_GOAL_PREFIX);
        try { goal.moveToBeginning(); } catch (e) {}
        setPos2(goal, end);
        var rest = rot.value;
        var parentRot0 = layer.parent ? worldAngle(layer.parent) : 0;
        rot.expression = ikOneExpr(goal.name, rest, wa, parentRot0);
        rot.expressionEnabled = true;
        return 'One-layer IK: goal "' + goal.name + '".';
    });

    button(g6, 'Remove IK', 'Remove RigForge IK expressions from the selected layers and delete their goal nulls.', function () {
        var comp = getComp();
        var sel = comp.selectedLayers;
        var goals = [];
        var found = 0;
        var i;
        function addGoal(n) {
            for (var k = 0; k < goals.length; k++) if (goals[k] === n) return;
            goals.push(n);
        }
        for (i = 0; i < sel.length; i++) {
            var layer = sel[i];
            if (layer.name.indexOf(IK_GOAL_PREFIX) === 0) { addGoal(layer.name); found++; }
            var rot = layer.transform.rotation;
            var ex = rot.expression;
            if (ex && ex.indexOf(IK_MARK) >= 0) {
                var gn = ikGoalFromExpr(ex);
                if (gn) addGoal(gn);
                rot.expression = '';
                found++;
            }
        }
        if (found === 0) throw new Error('Select IK layers or an IK goal to remove.');
        for (i = 0; i < goals.length; i++) {
            var goalName = goals[i];
            var target = 'goal:"' + goalName + '"';
            for (var j = 1; j <= comp.numLayers; j++) {
                var L = comp.layer(j);
                var e = L.transform.rotation.expression;
                if (e && e.indexOf(IK_MARK) >= 0 && e.indexOf(target) >= 0) L.transform.rotation.expression = '';
            }
            var g = findLayerByName(comp, goalName);
            if (g) g.remove();
        }
        return 'IK removed (' + goals.length + ' goal(s)).';
    });

    // ---- Bones ----
    var g7 = group('Bones');

    button(g7, 'Bone Chain', 'Create a bone null per selected layer, chain the bones, and parent each layer to its bone.', function () {
        var comp = getComp();
        var layers = selectedLayers();
        var arr = [];
        var i;
        for (i = 0; i < layers.length; i++) arr.push(layers[i]);
        arr.sort(function (a, b) {
            var da = layerDepth(a), db = layerDepth(b);
            if (da !== db) return da - db;
            return posOf(a)[0] - posOf(b)[0];
        });
        var worlds = [];
        for (i = 0; i < arr.length; i++) worlds.push(worldPos(arr[i]));
        var startN = nextBoneNumber(comp);
        var bones = [];
        for (i = 0; i < arr.length; i++) {
            var b = comp.layers.addNull();
            b.name = 'Bone ' + (startN + i);
            try { b.moveToBeginning(); } catch (e) {}
            setPos2(b, worlds[i]);
            bones.push(b);
        }
        for (i = 1; i < bones.length; i++) parentKeepWorld(bones[i], bones[i - 1]);
        for (i = 0; i < arr.length; i++) parentKeepWorld(arr[i], bones[i]);
        return 'Created ' + bones.length + ' bone(s).';
    });

    button(g7, 'Remove Bones', 'Delete bone nulls and unparent their layers in place.', function () {
        var comp = getComp();
        var removed = 0, unparented = 0;
        for (var i = comp.numLayers; i >= 1; i--) {
            var L = comp.layer(i);
            var isBone = /^Bone \d+$/.test(L.name);
            try { if (L.nullLayer === false) isBone = false; } catch (e) {}
            if (!isBone) continue;
            for (var j = comp.numLayers; j >= 1; j--) {
                var C = comp.layer(j);
                if (C.parent === L) {
                    unparentKeep(C);
                    unparented++;
                }
            }
            L.remove();
            removed++;
        }
        if (removed === 0) throw new Error('No bone nulls found.');
        return 'Removed ' + removed + ' bone(s), unparented ' + unparented + ' layer(s).';
    });

    status('Ready. Select layers or properties, then use a tool.');

    if (win instanceof Window) win.show();
    else { try { win.layout.layout(true); } catch (e) {} }

})(this);
