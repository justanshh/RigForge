// RigForge - Beta
// Based on Duik by Nicolas Dufresne and contributors (RxLaboratory), GPLv3.
// EffectCraft port modifications Copyright (c) 2026 Ansh.
// ====== RigForge compact UI ======
// Canonical source of the RigForge panel UI.
// build-panel.ps1 splices this file between the Duik icon declarations and the
// engine init block of REA\RigForge.jsx.
// ES3 only: var declarations, no arrow functions, try/catch around host calls.

var rfPanel = null;
var rfStatusText = null;
var rfActions = {};
var rfPages = {};
var rfPageStack = null;
var rfCurrentPage = null;
var rfMenuRows = {};

// -------- Small helpers --------

function rfStr( rfValue, rfDefault )
{
    if ( rfValue === undefined || rfValue === null ) return rfDefault;
    return String( rfValue );
}

function rfBool( rfValue, rfDefault )
{
    if ( rfValue === undefined || rfValue === null ) return rfDefault;
    return !!rfValue;
}

function rfInt( rfValue, rfDefault )
{
    var rfN = parseInt( String( rfValue ), 10 );
    return isNaN( rfN ) ? rfDefault : rfN;
}

function rfSetting( rfKey, rfDefault )
{
    try
    {
        var rfValue = DuESF.scriptSettings.get( rfKey, rfDefault );
        if ( rfValue === undefined || rfValue === null ) return rfDefault;
        return rfValue;
    }
    catch ( eSetting ) { return rfDefault; }
}

function rfBoolSetting( rfKey, rfDefault )
{
    var rfValue = rfSetting( rfKey, rfDefault );
    if ( typeof rfValue == 'string' ) return rfValue == 'true' || rfValue == '1';
    return !!rfValue;
}

function rfSaveSetting( rfKey, rfValue )
{
    try
    {
        DuESF.scriptSettings.set( rfKey, rfValue );
        DuESF.scriptSettings.save();
    }
    catch ( eSave ) {}
}

// Returns the first function found at one of the given RigForge paths, or null.
// Used to keep buttons for engine features which may not exist yet safely disabled.
function rfAvailable( rfPaths )
{
    for ( var rfP = 0; rfP < rfPaths.length; rfP++ )
    {
        var rfParts = String( rfPaths[ rfP ] ).split( '.' );
        if ( rfParts[ 0 ] != 'RigForge' ) continue;
        var rfObj = RigForge;
        for ( var rfI = 1; rfI < rfParts.length; rfI++ )
        {
            if ( !rfObj ) break;
            try { rfObj = rfObj[ rfParts[ rfI ] ]; } catch ( ePath ) { rfObj = null; }
        }
        if ( typeof rfObj == 'function' ) return rfObj;
    }
    return null;
}

// Updates the status line (never the debug log, never a log statictext).
function rfStatus( rfMessage )
{
    var rfMsg = String( rfMessage );
    try { if ( rfStatusText ) rfStatusText.text = rfMsg; } catch ( eStatus ) {}
    try { if ( rfPanel && rfPanel.layout ) rfPanel.layout.layout( true ); } catch ( eLayout ) {}
}

// Runs a RigForge action in an undo group and reports the result in the status line.
function rfRun( rfLabel, rfActionFn )
{
    var rfUndo = false;
    try { app.beginUndoGroup( rfLabel ); rfUndo = true; } catch ( eUndo ) {}
    try
    {
        var rfResult = rfActionFn();
        if ( rfResult === undefined || rfResult === null || rfResult === '' ) rfStatus( rfLabel + ' done.' );
        else rfStatus( String( rfResult ) );
    }
    catch ( eAction )
    {
        rfStatus( rfLabel + ' failed: ' + ( eAction.message || eAction ) );
    }
    if ( rfUndo ) { try { app.endUndoGroup(); } catch ( eEndUndo ) {} }
}

function rfAction( rfKey, rfLabel, rfRunFn )
{
    rfActions[ rfKey ] = { key: rfKey, label: rfLabel, run: rfRunFn };
    return rfActions[ rfKey ];
}

// Registers an action which calls the first available engine function, with no arguments.
function rfActionFromPaths( rfKey, rfLabel, rfPaths )
{
    return rfAction( rfKey, rfLabel, function ()
    {
        var rfFn = rfAvailable( rfPaths );
        if ( !rfFn ) return rfLabel + ': not available';
        rfFn();
        return rfLabel;
    } );
}

function rfRunAction( rfKey, rfOpts )
{
    var rfA = rfActions[ rfKey ];
    if ( !rfA ) return;
    rfRun( rfA.label, function () { return rfA.run( rfOpts || {} ); } );
}

// Adds an icon button to a DuScriptUI toolbar and wires it to a registered action.
function rfAddButton( rfToolbar, rfLabel, rfIcon, rfTip, rfKey, rfOptionsFn )
{
    var rfButton = rfToolbar.addButton( rfLabel, rfIcon, rfTip );
    rfButton.onClick = function ()
    {
        var rfOpts = {};
        try { if ( rfOptionsFn ) rfOpts = rfOptionsFn(); } catch ( eOpts ) { rfOpts = {}; }
        rfRunAction( rfKey, rfOpts );
    };
    return rfButton;
}

// Adds a toolbar button only when the engine function exists; otherwise disables it.
function rfAddToolButton( rfToolbar, rfText, rfIcon, rfTip, rfPaths, rfKey )
{
    var rfFn = rfAvailable( rfPaths );
    var rfButton = rfToolbar.addButton( rfText, rfIcon, rfFn ? rfTip : ( rfTip + '\n\nNot available in this engine build.' ) );
    if ( rfFn && rfKey )
    {
        rfButton.onClick = function () { rfRunAction( rfKey, {} ); };
    }
    else
    {
        try { rfButton.enabled = false; } catch ( eDisabled ) {}
    }
    return rfButton;
}

function rfAddDisabledButton( rfToolbar, rfText, rfIcon, rfTip )
{
    var rfButton = rfToolbar.addButton( rfText, rfIcon, rfTip + '\n\nNot available in this engine build.' );
    try { rfButton.enabled = false; } catch ( eDisabled ) {}
    return rfButton;
}

// A full-width menu row: icon on the left, label on the right.
function rfAddRowButton( rfContainer, rfText, rfIcon, rfTip, rfOnClick, rfEnabled )
{
    var rfButton = DuScriptUI.button( rfContainer, rfText, rfIcon, rfTip, false, 'row', 'left' );
    if ( rfOnClick && rfEnabled !== false ) rfButton.onClick = rfOnClick;
    else
    {
        try { rfButton.enabled = false; } catch ( eDisabled ) {}
        if ( rfOnClick ) rfButton.onClick = rfOnClick;
    }
    return rfButton;
}

// Small vertical spacer, like the ones used in Duik panels.
function rfSpacer( rfContainer )
{
    var rfSpace = rfContainer.add( 'group' );
    rfSpace.margins = 0;
    rfSpace.spacing = 0;
    rfSpace.size = [ -1, 3 ];
    return rfSpace;
}

function rfSubTitle( rfContainer, rfText )
{
    var rfTitle = DuScriptUI.staticText( rfContainer, rfText );
    rfTitle.alignment = [ 'center', 'top' ];
    return rfTitle;
}

// -------- Options controls --------

function rfOptionsGroup( rfContainer )
{
    var rfGroup = rfContainer.add( 'group' );
    rfGroup.orientation = 'column';
    rfGroup.alignment = [ 'fill', 'top' ];
    rfGroup.spacing = 2;
    rfGroup.margins = 0;
    return rfGroup;
}

function rfRow( rfContainer )
{
    var rfRowGroup = rfContainer.add( 'group' );
    rfRowGroup.orientation = 'row';
    rfRowGroup.alignment = [ 'fill', 'top' ];
    rfRowGroup.spacing = 4;
    return rfRowGroup;
}

function rfLabel( rfRowGroup, rfText )
{
    var rfLbl = rfRowGroup.add( 'statictext', undefined, rfText );
    rfLbl.alignment = [ 'left', 'center' ];
    return rfLbl;
}

function rfEdit( rfRowGroup, rfText, rfKey, rfDefault, rfWidth )
{
    rfLabel( rfRowGroup, rfText + ':' );
    var rfEditText = rfRowGroup.add( 'edittext', undefined, String( rfSetting( rfKey, rfDefault ) ) );
    rfEditText.characters = rfWidth || 6;
    rfEditText.alignment = [ 'fill', 'center' ];
    rfEditText.onChange = function () { rfSaveSetting( rfKey, rfEditText.text ); };
    return rfEditText;
}

function rfDrop( rfRowGroup, rfText, rfKey, rfDefault, rfTexts, rfValues )
{
    rfLabel( rfRowGroup, rfText + ':' );
    var rfDropList = rfRowGroup.add( 'dropdownlist', undefined, rfTexts );
    rfDropList.alignment = [ 'fill', 'center' ];
    rfDropList.rfValues = rfValues;

    var rfSaved = String( rfSetting( rfKey, rfDefault ) );
    var rfIndex = 0;
    for ( var rfI = 0; rfI < rfValues.length; rfI++ )
    {
        if ( String( rfValues[ rfI ] ) == rfSaved ) rfIndex = rfI;
    }
    try { rfDropList.selection = rfIndex; } catch ( eSelect ) {}

    var rfPersist = function ()
    {
        try { rfSaveSetting( rfKey, rfValues[ rfDropList.selection.index ] ); } catch ( ePersist ) {}
    };
    rfDropList.onChange = rfPersist;
    try { rfDropList.onSelect = rfPersist; } catch ( eOnSelect ) {}
    return rfDropList;
}

function rfDropValue( rfDropList )
{
    try { return rfDropList.rfValues[ rfDropList.selection.index ]; }
    catch ( eValue ) { return rfDropList.rfValues[ 0 ]; }
}

function rfCheck( rfRowGroup, rfText, rfKey, rfDefault )
{
    var rfCheckBox = rfRowGroup.add( 'checkbox', undefined, rfText );
    rfCheckBox.value = rfBoolSetting( rfKey, rfDefault );
    rfCheckBox.onClick = function () { rfSaveSetting( rfKey, rfCheckBox.value ); };
    return rfCheckBox;
}

// -------- Effect post-processing --------

function rfApplyLoopOptions( rfEffect, rfLoopType )
{
    if ( !rfEffect ) return;
    var rfProps = RigForge.PseudoEffect.INTERPOLATOR.props;
    try { rfEffect.property( rfProps[ 'In Extrapolation and loop' ][ 'Type' ].index ).setValue( rfLoopType ); } catch ( eIn ) {}
    try { rfEffect.property( rfProps[ 'Out Extrapolation and loop' ][ 'Type' ].index ).setValue( rfLoopType ); } catch ( eOut ) {}
}

function rfPropLayer( rfProp )
{
    try
    {
        if ( rfProp && rfProp.propertyGroup && rfProp.propertyDepth !== undefined )
        {
            var rfGroup = rfProp.propertyGroup( rfProp.propertyDepth );
            if ( rfGroup ) return rfGroup;
        }
    }
    catch ( eGroup ) {}
    try { return new DuAEProperty( rfProp ).layer; } catch ( eLayer ) {}
    return null;
}

function rfSetEffectValue( rfEffect, rfPropName, rfValue )
{
    try { rfEffect.property( rfPropName ).setValue( rfValue ); return true; } catch ( eSet ) {}
    return false;
}

function rfApplyWiggleOptions( rfOpts )
{
    var rfFreq = rfStr( rfOpts.wiggleFreq, '' );
    var rfAmp = rfStr( rfOpts.wiggleAmplitude, '' );
    if ( rfFreq === '' && rfAmp === '' ) return;

    var rfProps = [];
    try { rfProps = DuAEComp.getSelectedProps(); } catch ( eProps ) { rfProps = []; }

    for ( var rfI = 0; rfI < rfProps.length; rfI++ )
    {
        var rfLayer = rfPropLayer( rfProps[ rfI ] );
        if ( !rfLayer ) continue;

        var rfParade = null;
        try { rfParade = rfLayer.property( 'ADBE Effect Parade' ); } catch ( eParade ) { rfParade = null; }
        if ( !rfParade ) continue;

        for ( var rfJ = 1; rfJ <= rfParade.numProperties; rfJ++ )
        {
            var rfEffect = null;
            try { rfEffect = rfParade.property( rfJ ); } catch ( eEffect ) { rfEffect = null; }
            if ( !rfEffect ) continue;

            var rfName = '';
            try { rfName = String( rfEffect.name ); } catch ( eName ) {}
            if ( rfName.indexOf( 'Wiggle' ) < 0 ) continue;

            if ( rfFreq !== '' )
            {
                var rfF = parseFloat( rfFreq );
                if ( !rfSetEffectValue( rfEffect, 'Frequency', rfF ) )
                {
                    try { rfSetEffectValue( rfEffect.property( 'X' ), 'Frequency', rfF ); } catch ( eXF ) {}
                    try { rfSetEffectValue( rfEffect.property( 'Y' ), 'Frequency', rfF ); } catch ( eYF ) {}
                    try { rfSetEffectValue( rfEffect.property( 'Z' ), 'Frequency', rfF ); } catch ( eZF ) {}
                }
            }
            if ( rfAmp !== '' )
            {
                var rfA = parseFloat( rfAmp );
                if ( !rfSetEffectValue( rfEffect, 'Amplitude', rfA ) )
                {
                    try { rfSetEffectValue( rfEffect.property( 'X' ), 'Amplitude', rfA ); } catch ( eXA ) {}
                    try { rfSetEffectValue( rfEffect.property( 'Y' ), 'Amplitude', rfA ); } catch ( eYA ) {}
                    try { rfSetEffectValue( rfEffect.property( 'Z' ), 'Amplitude', rfA ); } catch ( eZA ) {}
                }
            }
        }
    }
}

// -------- Controller actions --------

function rfCreateController( rfLabel, rfType, rfOpts )
{
    var rfParent = rfBool( rfOpts.parent, false );
    var rfSingle = rfBool( rfOpts.single, false );
    RigForge.Controller.fromLayers( rfType, rfParent, rfSingle );
    return rfLabel + ' controller: parent=' + rfParent + ', oneForAll=' + rfSingle;
}

// -------- Bone actions --------

rfAction( 'boneArm', 'Arm', function ( rfOpts )
{
    var rfName = rfStr( rfOpts.name, '' );
    var rfType = rfStr( rfOpts.limbType, OCO.LimbType.HOMINOID );
    var rfSide = rfStr( rfOpts.side, OCO.Side.LEFT );
    var rfFull = rfBool( rfOpts.full, true );
    var rfShoulder = rfBool( rfOpts.shoulder, false );
    var rfClaws = rfBool( rfOpts.claws, false );
    var rfLink = rfBool( rfOpts.forceLink, false );
    RigForge.Bone.arm( rfName, rfType, rfSide, rfShoulder, true, true, rfFull, rfClaws, undefined, rfLink );
    return 'Arm: side=' + ( rfSide || 'none' ) + ', type=' + rfType + ', full=' + rfFull + ', shoulder=' + rfShoulder + ', claws=' + rfClaws + ', link=' + rfLink;
} );

rfAction( 'boneLeg', 'Leg', function ( rfOpts )
{
    var rfName = rfStr( rfOpts.name, '' );
    var rfType = rfStr( rfOpts.limbType, OCO.LimbType.HOMINOID );
    var rfSide = rfStr( rfOpts.side, OCO.Side.LEFT );
    var rfFull = rfBool( rfOpts.full, true );
    var rfClaws = rfBool( rfOpts.claws, false );
    var rfLink = rfBool( rfOpts.forceLink, false );
    RigForge.Bone.leg( rfName, rfType, rfSide, true, true, rfFull, rfClaws, undefined, rfLink );
    return 'Leg: side=' + ( rfSide || 'none' ) + ', type=' + rfType + ', full=' + rfFull + ', claws=' + rfClaws + ', link=' + rfLink;
} );

rfAction( 'boneSpine', 'Spine', function ( rfOpts )
{
    var rfName = rfStr( rfOpts.name, '' );
    var rfFull = rfBool( rfOpts.full, true );
    var rfNeck = rfInt( rfOpts.neck, 1 );
    var rfSpine = rfInt( rfOpts.spine, 2 );
    var rfLink = rfBool( rfOpts.forceLink, false );
    RigForge.Bone.spine( rfName, rfFull, rfNeck, rfSpine, rfFull, rfLink );
    return 'Spine: neck=' + rfNeck + ', spine=' + rfSpine + ', head/hips=' + rfFull + ', link=' + rfLink;
} );

rfAction( 'boneTail', 'Tail', function ( rfOpts )
{
    var rfName = rfStr( rfOpts.name, '' );
    var rfNum = rfInt( rfOpts.tail, 3 );
    var rfLink = rfBool( rfOpts.forceLink, false );
    RigForge.Bone.tail( rfName, rfNum, rfLink );
    return 'Tail: bones=' + rfNum + ', link=' + rfLink;
} );

// -------- Controller actions --------

rfAction( 'ctrlRotation', 'Rotation', function ( rfOpts ) { return rfCreateController( 'Rotation', RigForge.Controller.Type.ROTATION, rfOpts ); } );
rfAction( 'ctrlPosition', 'Position', function ( rfOpts ) { return rfCreateController( 'Position', RigForge.Controller.Type.POSITION, rfOpts ); } );
rfAction( 'ctrlNull', 'Null', function ( rfOpts ) { return rfCreateController( 'Null', RigForge.Controller.Type.NULL, rfOpts ); } );
rfAction( 'ctrlTransform', 'Transform', function ( rfOpts ) { return rfCreateController( 'Transform', RigForge.Controller.Type.TRANSFORM, rfOpts ); } );
rfAction( 'ctrlSlider', 'Slider', function ( rfOpts ) { return rfCreateController( 'Slider', RigForge.Controller.Type.SLIDER, rfOpts ); } );
rfAction( 'ctrl2DSlider', '2D Slider', function ( rfOpts ) { return rfCreateController( '2D Slider', RigForge.Controller.Type.DOUBLE_SLIDER, rfOpts ); } );
rfAction( 'ctrlAngle', 'Angle', function ( rfOpts ) { return rfCreateController( 'Angle', RigForge.Controller.Type.ANGLE, rfOpts ); } );
rfAction( 'ctrlHead', 'Head', function ( rfOpts ) { return rfCreateController( 'Head', RigForge.Controller.Type.HEAD, rfOpts ); } );
rfAction( 'ctrlFoot', 'Foot', function ( rfOpts ) { return rfCreateController( 'Foot', RigForge.Controller.Type.FOOT, rfOpts ); } );
rfAction( 'ctrlHand', 'Hand', function ( rfOpts ) { return rfCreateController( 'Hand', RigForge.Controller.Type.HAND, rfOpts ); } );
rfAction( 'ctrlHips', 'Hips', function ( rfOpts ) { return rfCreateController( 'Hips', RigForge.Controller.Type.HIPS, rfOpts ); } );
rfAction( 'ctrlSpine', 'Spine', function ( rfOpts ) { return rfCreateController( 'Spine', RigForge.Controller.Type.SPINE, rfOpts ); } );

rfAction( 'ctrlSelect', 'Select controllers', function () { RigForge.Controller.select(); return 'Selected controllers'; } );
rfAction( 'ctrlShowHide', 'Show/hide ctrls', function () { RigForge.Controller.toggleVisibility(); return 'Toggled controller visibility'; } );
rfAction( 'ctrlTag', 'Tag as ctrls', function () { RigForge.Controller.tag(); return 'Tagged as controllers'; } );
rfAction( 'ctrlBake', 'Bake', function () { RigForge.Controller.bake(); return 'Bake controllers'; } );
rfAction( 'ctrlExtract', 'Extract', function ( rfOpts )
{
    var rfUseEP = rfBool( rfOpts.useEP, true );
    var rfBake = rfBool( rfOpts.bake, true );
    RigForge.Controller.extract( undefined, rfUseEP, rfBake );
    return 'Extract: essentialProps=' + rfUseEP + ', bake=' + rfBake;
} );

// -------- Constraint actions --------

rfAction( 'ik', 'IK', function ( rfOpts )
{
    var rfMode = rfStr( rfOpts.ikType, 'auto' );
    var rfIKType;
    var rfForceBezier = false;
    var rfBezierFK = false;
    if ( rfMode == 'oneTwo' ) rfIKType = RigForge.Constraint.IKType.ONE_TWO;
    else if ( rfMode == 'twoOne' ) rfIKType = RigForge.Constraint.IKType.TWO_ONE;
    else if ( rfMode == 'bezier' ) { rfForceBezier = true; }
    else if ( rfMode == 'bezierFK' ) { rfForceBezier = true; rfBezierFK = true; }
    RigForge.Constraint.ik( rfIKType, rfForceBezier, undefined, undefined, rfBezierFK );
    return 'IK: type=' + rfMode + ', bezier=' + rfForceBezier + ', bezierFK=' + rfBezierFK;
} );

rfAction( 'fk', 'FK', function () { RigForge.Constraint.fk(); return 'FK'; } );

rfAction( 'autoParent', 'Auto-Parent', function ( rfOpts )
{
    var rfOrphans = rfBool( rfOpts.orphans, false );
    var rfOrder = rfBool( rfOpts.order, false );
    RigForge.Constraint.autoParent( rfOrphans, undefined, rfOrder );
    return 'Auto-Parent: orphansOnly=' + rfOrphans + ', selectionOrder=' + rfOrder;
} );

rfAction( 'pinAdd', 'Add Pin', function ( rfOpts )
{
    var rfProps = rfOpts.props;
    if ( !rfProps ) { try { rfProps = DuAEComp.getSelectedProps(); } catch ( eProps ) { rfProps = []; } }
    if ( !rfProps || rfProps.length === 0 ) return 'Add Pin: no selected property';

    var rfTangents = rfBool( rfOpts.tangents, true );
    var rfCreated = 0;
    var rfErrors = 0;
    for ( var rfI = 0; rfI < rfProps.length; rfI++ )
    {
        try
        {
            var rfPins = RigForge.Pin.add( rfProps[ rfI ], rfTangents );
            if ( rfPins && rfPins.length ) rfCreated += rfPins.length;
        }
        catch ( ePin ) { rfErrors++; }
    }
    return 'Add Pin: tangents=' + rfTangents + ', created=' + rfCreated + ( rfErrors ? ', errors=' + rfErrors : '' );
} );

// -------- Automation actions --------

rfAction( 'wiggle', 'Wiggle', function ( rfOpts )
{
    var rfSeparate = rfBool( rfOpts.separate, false );
    var rfIndividual = rfBool( rfOpts.individual, false );
    RigForge.Automation.wiggle( rfSeparate, rfIndividual );
    rfApplyWiggleOptions( rfOpts );
    var rfFreq = rfStr( rfOpts.wiggleFreq, '' );
    var rfAmp = rfStr( rfOpts.wiggleAmplitude, '' );
    return 'Wiggle: separate=' + rfSeparate + ', individual=' + rfIndividual + ', freq=' + ( rfFreq === '' ? 'default' : rfFreq ) + ', amp=' + ( rfAmp === '' ? 'default' : rfAmp );
} );

rfAction( 'looper', 'Looper', function ( rfOpts )
{
    var rfEffect = RigForge.Automation.looper();
    var rfLoopType = rfInt( rfOpts.loopType, 4 );
    rfApplyLoopOptions( rfEffect, rfLoopType );
    return 'Looper: loopType=' + rfLoopType;
} );

rfAction( 'kleaner', 'Kleaner', function () { RigForge.Automation.kleaner(); return 'Kleaner'; } );
rfAction( 'randomMotion', 'Random motion', function () { RigForge.Automation.random(); return 'Random motion'; } );
rfAction( 'effector', 'Effector', function () { RigForge.Automation.effector(); return 'Effector'; } );
rfAction( 'swink', 'Swink', function () { RigForge.Automation.swink(); return 'Swink'; } );
rfAction( 'wheel', 'Wheel', function () { RigForge.Automation.wheel(); return 'Wheel'; } );
rfAction( 'moveAway', 'Move away', function () { RigForge.Automation.moveAway(); return 'Move away'; } );
rfAction( 'motionTrail', 'Motion trail', function () { RigForge.Automation.motionTrail(); return 'Motion trail'; } );
rfAction( 'walk', 'Walk/Run cycle', function () { RigForge.Automation.walk(); return 'Walk/Run cycle'; } );
rfAction( 'xSheet', 'X-Sheet', function () { RigForge.Animation.xSheet(); return 'X-Sheet'; } );
rfAction( 'paintRig', 'Paint Rig', function () { RigForge.Automation.paintRig(); return 'Paint rig'; } );

rfAction( 'consList', 'Add list', function () { RigForge.Constraint.list(); return 'Added list'; } );
rfAction( 'consSplit', 'Split values', function () { RigForge.Constraint.separateDimensions(); return 'Separated dimensions'; } );
rfAction( 'removeExpressions', 'Remove expressions', function () { RigForge.Automation.removeExpressions(); return 'Removed expressions'; } );
rfAction( 'copyExpression', 'Copy expression', function () { RigForge.Automation.copyExpression(); return 'Copied expression'; } );
rfAction( 'pasteExpression', 'Paste expression', function () { RigForge.Automation.pasteExpression(); return 'Pasted expression'; } );
rfAction( 'bakeExpressions', 'Bake expressions', function () { RigForge.Automation.bakeExpressions(); return 'Baked expressions'; } );
rfAction( 'bakeComposition', 'Bake composition', function () { RigForge.Automation.bakeComposition(); return 'Baked composition'; } );

rfAction( 'editExpression', 'Edit expression', function ()
{
    var rfProps = [];
    try { rfProps = DuAEComp.getSelectedProps(); } catch ( eProps ) { rfProps = []; }
    if ( !rfProps || rfProps.length === 0 ) return 'Edit expression: no selected property';
    RigForge.Tool.editExpression( rfProps[ 0 ] );
    return 'Edit expression';
} );

rfAction( 'timeRemap', 'Time Remap', function () { RigForge.Automation.timeRemap(); return 'Time remap'; } );

// -------- Animation actions --------

rfAction( 'animCopy', 'Copy', function () { RigForge.Animation.copy(); return 'Copy animation'; } );
rfAction( 'animPaste', 'Paste', function ( rfOpts )
{
    var rfReplace = rfBool( rfOpts.replace, false );
    var rfOffset = rfBool( rfOpts.offset, false );
    var rfReverse = rfBool( rfOpts.reverse, false );
    RigForge.Animation.paste( undefined, rfReplace, rfOffset, rfReverse );
    return 'Paste: replace=' + rfReplace + ', offset=' + rfOffset + ', reverse=' + rfReverse;
} );

rfAction( 'seqLayers', 'Sequence layers', function ( rfOpts )
{
    var rfDuration = rfInt( rfOpts.duration, 24 );
    var rfMove = rfBool( rfOpts.moveLayers, true );
    var rfUseIn = rfBool( rfOpts.useInPoints, true );
    var rfReverse = rfBool( rfOpts.reverse, false );
    RigForge.Animation.sequenceLayers( rfDuration, rfMove, rfUseIn, rfReverse );
    return 'Sequence layers: duration=' + rfDuration + 'f, move=' + rfMove + ', useInPoints=' + rfUseIn + ', reverse=' + rfReverse;
} );

rfAction( 'seqKeys', 'Sequence keys', function ( rfOpts )
{
    var rfDuration = rfInt( rfOpts.duration, 24 );
    var rfReverse = rfBool( rfOpts.reverse, false );
    RigForge.Animation.sequenceKeys( rfDuration, rfReverse );
    return 'Sequence keys: duration=' + rfDuration + 'f, reverse=' + rfReverse;
} );

// -------- Camera and tools --------

rfActionFromPaths( 'framingGuides', 'Framing Guides', [ 'RigForge.Camera.frame' ] );
rfActionFromPaths( 'cam2D', '2D Camera', [ 'RigForge.Camera.twoDCamera' ] );
rfActionFromPaths( 'camScaleZ', 'Scale Z-Link', [ 'RigForge.Camera.scaleZLink' ] );

rfActionFromPaths( 'toolCrop', 'Crop precompositions', [ 'RigForge.Tool.cropPrecompositions' ] );
rfActionFromPaths( 'toolSearchReplace', 'Search/replace', [ 'RigForge.Tool.searchReplace', 'RigForge.SearchReplace.run', 'RigForge.Layer.searchReplace' ] );
rfActionFromPaths( 'toolRename', 'Rename', [ 'RigForge.Tool.rename', 'RigForge.Layer.renameTool' ] );
rfActionFromPaths( 'toolSettings', 'Settings', [ 'RigForge.Tool.settings', 'RigForge.Settings.open' ] );
rfActionFromPaths( 'toolNotes', 'Notes', [ 'RigForge.Tool.notes', 'RigForge.Notes.open' ] );
rfActionFromPaths( 'toolLayerManager', 'Layer Manager', [ 'RigForge.Tool.layerManager', 'RigForge.LayerManager.open' ] );
rfActionFromPaths( 'ctrlSettings', 'Controller settings', [ 'RigForge.Tool.controllerSettings' ] );
rfActionFromPaths( 'randomizeExpression', 'Randomize expression', [ 'RigForge.Tool.randomizeExpression', 'RigForge.Automation.randomizeExpression' ] );
rfActionFromPaths( 'reloadExpressions', 'Reload expressions', [ 'RigForge.Tool.reloadExpressions' ] );

// -------- Pages --------

function rfCreatePage( rfId, rfTitleText )
{
    var rfPageGroup = rfPageStack.add( 'group' );
    rfPageGroup.orientation = 'column';
    rfPageGroup.alignment = [ 'fill', 'top' ];
    rfPageGroup.spacing = 2;
    rfPageGroup.visible = false;

    var rfTitleRow = rfPageGroup.add( 'group' );
    rfTitleRow.orientation = 'row';
    rfTitleRow.alignment = [ 'fill', 'top' ];
    rfTitleRow.spacing = 4;

    var rfBack = DuScriptUI.button( rfTitleRow, '', w16_back, 'Back to the menu' );
    rfBack.onClick = function () { rfShowPage( 'menu' ); };

    var rfTitleLabel = DuScriptUI.staticText( rfTitleRow, rfTitleText );
    rfTitleLabel.alignment = [ 'left', 'center' ];

    var rfTitleFill = rfTitleRow.add( 'statictext', undefined, ' ' );
    rfTitleFill.alignment = [ 'fill', 'fill' ];

    DuScriptUI.separator( rfPageGroup );
    rfPages[ rfId ] = rfPageGroup;
    return rfPageGroup;
}

function rfShowPage( rfId )
{
    if ( !rfPages[ rfId ] ) rfBuildPage( rfId );
    if ( !rfPages[ rfId ] ) return;

    for ( var rfKey in rfPages )
    {
        if ( !Object.prototype.hasOwnProperty.call( rfPages, rfKey ) ) continue;
        try { rfPages[ rfKey ].visible = ( rfKey == rfId ); } catch ( eVisible ) {}
    }
    rfCurrentPage = rfId;

    // Blue highlight for the active menu row.
    for ( var rfRowKey in rfMenuRows )
    {
        if ( !Object.prototype.hasOwnProperty.call( rfMenuRows, rfRowKey ) ) continue;
        try
        {
            var rfMenuButton = rfMenuRows[ rfRowKey ];
            if ( !rfMenuButton.label ) continue;
            DuScriptUI.setTextColor( rfMenuButton.label, rfRowKey == rfId ? DuColor.Color.APP_HIGHLIGHT_COLOR : DuColor.Color.APP_TEXT_COLOR );
        }
        catch ( eHighlight ) {}
    }

    try { rfPanel.layout.layout( true ); } catch ( eLayout ) {}
}

function rfBuildPage( rfId )
{
    if ( rfId == 'menu' ) rfBuildMenuPage();
    else if ( rfId == 'oco' ) rfBuildOcoPage();
    else if ( rfId == 'bones' ) rfBuildBonesPage();
    else if ( rfId == 'controllers' ) rfBuildControllersPage();
    else if ( rfId == 'constraints' ) rfBuildConstraintsPage();
    else if ( rfId == 'automation' ) rfBuildAutomationPage();
    else if ( rfId == 'animation' ) rfBuildAnimationPage();
    else if ( rfId == 'camera' ) rfBuildCameraPage();
    else if ( rfId == 'tools' ) rfBuildToolsPage();
    else if ( rfId == 'help' ) rfBuildHelpPage();
    else if ( rfId == 'about' ) rfBuildAboutPage();
}

function rfAddMenuRow( rfMenu, rfLabelText, rfIcon, rfPageId )
{
    var rfRowButton = DuScriptUI.button( rfMenu, rfLabelText, rfIcon, 'Open ' + rfLabelText, false, 'row', 'left' );
    rfRowButton.onClick = function () { rfShowPage( rfPageId ); };
    rfMenuRows[ rfPageId ] = rfRowButton;
    return rfRowButton;
}

function rfBuildMenuPage()
{
    var rfMenu = rfPageStack.add( 'group' );
    rfMenu.orientation = 'column';
    rfMenu.alignment = [ 'fill', 'top' ];
    rfMenu.spacing = 0;
    rfMenu.visible = false;
    rfPages[ 'menu' ] = rfMenu;

    rfAddMenuRow( rfMenu, 'OCO Meta-rig', w16_oco, 'oco' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, 'Bones', w16_bones, 'bones' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, 'Links & constraints', w16_constraint, 'constraints' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, 'Controllers', w16_controller, 'controllers' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, 'Automation & expressions', w16_automation, 'automation' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, 'Animation', w16_animation, 'animation' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, 'Camera', w16_camera, 'camera' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, 'Tools', w16_tools, 'tools' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, 'Get help', w16_help, 'help' );
    DuScriptUI.separator( rfMenu );
    rfAddMenuRow( rfMenu, '\u2665 Duik', w16_heart, 'about' );
}

function rfBuildOcoPage()
{
    var rfPage = rfCreatePage( 'oco', 'OCO Meta-rig' );
    rfSubTitle( rfPage, 'Open Cut-Out' );
    var rfNote = DuScriptUI.staticText( rfPage, 'OCO tools are provided by the Duik engine.' );
    rfNote.alignment = [ 'center', 'top' ];
    var rfBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddToolButton( rfBar, 'OCO Settings', w16_oco, 'Open the OCO settings.', [ 'RigForge.Tool.ocoSettings', 'OCOConfig' ], null );
    rfAddToolButton( rfBar, 'Import OCO', w16_folder, 'Import an Open Cut-Out file.', [ 'RigForge.Tool.importOCO' ], null );
}

function rfBuildBonesPage()
{
    var rfPage = rfCreatePage( 'bones', 'Bones' );
    var rfOptsG = rfOptionsGroup( rfPage );

    var rfR1 = rfRow( rfOptsG );
    var rfNameEdit = rfEdit( rfR1, 'Name', 'rigforge/opts/boneName', '', 14 );
    var rfSideDrop = rfDrop( rfR1, 'Side', 'rigforge/opts/boneSide', 'L', [ 'None', 'Left', 'Right' ], [ '', 'L', 'R' ] );

    var rfR2 = rfRow( rfOptsG );
    var rfLimbDrop = rfDrop( rfR2, 'Limb', 'rigforge/opts/boneLimb', 'hominoid',
        [ 'Hominoid', 'Plantigrade', 'Digitigrade', 'Ungulate', 'Arthropod' ],
        [ 'hominoid', 'plantigrade', 'digitigrade', 'ungulate', 'arthropod' ] );
    var rfFullCheck = rfCheck( rfR2, 'Full', 'rigforge/opts/boneFull', true );
    var rfShoulderCheck = rfCheck( rfR2, 'Shoulder', 'rigforge/opts/boneShoulder', false );
    var rfClawsCheck = rfCheck( rfR2, 'Claws', 'rigforge/opts/boneClaws', false );
    var rfLinkCheck = rfCheck( rfR2, 'Link', 'rigforge/opts/boneForceLink', false );

    var rfR3 = rfRow( rfOptsG );
    var rfNeckEdit = rfEdit( rfR3, 'Neck', 'rigforge/opts/boneNeck', '1', 3 );
    var rfSpineEdit = rfEdit( rfR3, 'Spine', 'rigforge/opts/boneSpine', '2', 3 );
    var rfTailEdit = rfEdit( rfR3, 'Tail', 'rigforge/opts/boneTail', '3', 3 );

    var rfReadOpts = function ()
    {
        return {
            name: rfNameEdit.text,
            side: rfDropValue( rfSideDrop ),
            limbType: rfDropValue( rfLimbDrop ),
            full: rfFullCheck.value,
            shoulder: rfShoulderCheck.value,
            claws: rfClawsCheck.value,
            forceLink: rfLinkCheck.value,
            neck: rfNeckEdit.text,
            spine: rfSpineEdit.text,
            tail: rfTailEdit.text
        };
    };

    DuScriptUI.separator( rfPage, 'Create bones' );
    var rfBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddButton( rfBar, 'Arm', w16_arm, 'Create an arm from the selected layers.', 'boneArm', rfReadOpts );
    rfAddButton( rfBar, 'Leg', w16_leg, 'Create a leg from the selected layers.', 'boneLeg', rfReadOpts );
    rfAddButton( rfBar, 'Spine', w16_spine, 'Create a spine from the selected layers.', 'boneSpine', rfReadOpts );
    rfAddButton( rfBar, 'Tail', w16_tail, 'Create a tail from the selected layers.', 'boneTail', rfReadOpts );
}

function rfBuildControllersPage()
{
    var rfPage = rfCreatePage( 'controllers', 'Controllers' );
    var rfOptsG = rfOptionsGroup( rfPage );
    var rfR1 = rfRow( rfOptsG );
    var rfParentCheck = rfCheck( rfR1, 'Parent layers', 'rigforge/opts/ctrlParent', false );
    var rfSingleCheck = rfCheck( rfR1, 'One for all', 'rigforge/opts/ctrlSingle', false );
    var rfR2 = rfRow( rfOptsG );
    var rfEPCheck = rfCheck( rfR2, 'Extract: essential props', 'rigforge/opts/ctrlUseEP', true );
    var rfBakeCheck = rfCheck( rfR2, 'Extract: bake', 'rigforge/opts/ctrlBake', true );

    var rfReadCtrl = function () { return { parent: rfParentCheck.value, single: rfSingleCheck.value }; };
    var rfReadExtract = function () { return { useEP: rfEPCheck.value, bake: rfBakeCheck.value }; };

    rfSubTitle( rfPage, 'Controllers' );
    var rfManageBar = DuScriptUI.toolBar( rfPage, 3 );
    rfAddButton( rfManageBar, 'Select', w12_select, 'Select all the controllers in the composition.', 'ctrlSelect', function () { return {}; } );
    rfAddButton( rfManageBar, 'Show/hide', w12_show, 'Show or hide all the controllers.', 'ctrlShowHide', function () { return {}; } );
    rfAddButton( rfManageBar, 'Tag', w12_tag, 'Tag the selected layers as controllers.', 'ctrlTag', function () { return {}; } );
    rfAddButton( rfManageBar, 'Bake', w16_bake, 'Bake the selected controllers.', 'ctrlBake', function () { return {}; } );
    rfAddButton( rfManageBar, 'Extract', w16_extract, 'Extract the controllers of the selected precomposition.', 'ctrlExtract', rfReadExtract );
    rfAddToolButton( rfManageBar, 'Settings', w16_tools, 'Open the controller settings.', [ 'RigForge.Tool.controllerSettings' ], 'ctrlSettings' );

    rfSubTitle( rfPage, 'Create' );
    var rfCreateBar = DuScriptUI.toolBar( rfPage, 3 );
    rfAddButton( rfCreateBar, 'Rotation', w16_rotate, 'Create rotation controllers.', 'ctrlRotation', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Position', w16_move, 'Create position controllers.', 'ctrlPosition', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Null', w16_null, 'Create null controllers.', 'ctrlNull', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Transform', w16_move_rotate, 'Create transform controllers.', 'ctrlTransform', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Slider', w16_slider, 'Create slider controllers.', 'ctrlSlider', rfReadCtrl );
    rfAddButton( rfCreateBar, '2D Slider', w16_2d_slider, 'Create two-dimensional slider controllers.', 'ctrl2DSlider', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Angle', w16_angle, 'Create angle controllers.', 'ctrlAngle', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Head', w16_head, 'Create head controllers.', 'ctrlHead', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Foot', w16_foot, 'Create foot controllers.', 'ctrlFoot', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Hand', w16_left_hand, 'Create hand controllers.', 'ctrlHand', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Hips', w16_hips, 'Create hips controllers.', 'ctrlHips', rfReadCtrl );
    rfAddButton( rfCreateBar, 'Spine', w16_spine, 'Create spine controllers.', 'ctrlSpine', rfReadCtrl );
}

function rfBuildConstraintsPage()
{
    var rfPage = rfCreatePage( 'constraints', 'Links & constraints' );
    var rfOptsG = rfOptionsGroup( rfPage );
    var rfR1 = rfRow( rfOptsG );
    var rfIKDrop = rfDrop( rfR1, 'IK', 'rigforge/opts/ikType', 'auto',
        [ 'Standard (auto)', '1+2 layers', '2+1 layers', 'B\u00E9zier IK', 'B\u00E9zier FK' ],
        [ 'auto', 'oneTwo', 'twoOne', 'bezier', 'bezierFK' ] );

    var rfR2 = rfRow( rfOptsG );
    var rfOrphansCheck = rfCheck( rfR2, 'Parent orphans only', 'rigforge/opts/autoParentOrphans', false );
    var rfOrderCheck = rfCheck( rfR2, 'Parent by selection order', 'rigforge/opts/autoParentOrder', false );

    var rfReadIK = function () { return { ikType: rfDropValue( rfIKDrop ) }; };
    var rfReadParent = function () { return { orphans: rfOrphansCheck.value, order: rfOrderCheck.value }; };

    DuScriptUI.separator( rfPage, 'Constraints' );
    var rfConsBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddButton( rfConsBar, 'IK', w16_ik, 'Create an IK rig from the selected layers.', 'ik', rfReadIK );
    rfAddButton( rfConsBar, 'FK', w16_fk, 'Create an FK rig from the selected layers.', 'fk', function () { return {}; } );
    rfAddButton( rfConsBar, 'Auto-Parent', w16_auto_parent, 'Automatically parent the selected layers.', 'autoParent', rfReadParent );

    DuScriptUI.separator( rfPage, 'Pins' );
    var rfPinOptsG = rfOptionsGroup( rfPage );
    var rfR3 = rfRow( rfPinOptsG );
    var rfTangentsCheck = rfCheck( rfR3, 'Tangents', 'rigforge/opts/pinTangents', true );
    var rfPinBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddButton( rfPinBar, 'Add Pin', w16_pin, 'Add a pin to the selected property.', 'pinAdd', function () { return { tangents: rfTangentsCheck.value }; } );
}

function rfBuildAutomationPage()
{
    var rfPage = rfCreatePage( 'automation', 'Automation & expressions' );

    var rfTopBar = DuScriptUI.toolBar( rfPage, 3 );
    rfAddButton( rfTopBar, 'Add list', w16_items, 'Add a list to the selected properties.', 'consList', function () { return {}; } );
    rfAddButton( rfTopBar, 'Split values', w16_separate_dimensions, 'Separate the dimensions of the selected properties.', 'consSplit', function () { return {}; } );
    rfAddButton( rfTopBar, 'Remove expressions', w12_disable_expression, 'Remove the expressions from the selected properties.', 'removeExpressions', function () { return {}; } );

    DuScriptUI.separator( rfPage, 'Expression tools' );
    var rfExpBar = DuScriptUI.toolBar( rfPage, 3 );
    rfAddButton( rfExpBar, 'Edit expression', w16_expression, 'Edit the expression of the selected property.', 'editExpression', function () { return {}; } );
    rfAddButton( rfExpBar, 'Copy expression', w12_copy_expression, 'Copy the expression of the selected property.', 'copyExpression', function () { return {}; } );
    rfAddButton( rfExpBar, 'Paste expression', w12_paste_expression, 'Paste the copied expression.', 'pasteExpression', function () { return {}; } );
    rfAddToolButton( rfExpBar, 'Randomize', w16_random, 'Randomize the selected values.', [ 'RigForge.Tool.randomizeExpression', 'RigForge.Automation.randomizeExpression' ], 'randomizeExpression' );
    rfAddButton( rfExpBar, 'Bake expressions', w16_bake, 'Bake the expressions to keyframes.', 'bakeExpressions', function () { return {}; } );

    DuScriptUI.separator( rfPage, 'Composition' );
    var rfCompBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddButton( rfCompBar, 'Bake composition', w12_comp_baker, 'Bake the expressions of the composition.', 'bakeComposition', function () { return {}; } );
    rfAddButton( rfCompBar, 'Time remap', w16_time_remap, 'Enable time remapping on the selected layers.', 'timeRemap', function () { return {}; } );

    var rfOptsG = rfOptionsGroup( rfPage );
    var rfR1 = rfRow( rfOptsG );
    var rfFreqEdit = rfEdit( rfR1, 'Wiggle freq', 'rigforge/opts/wiggleFreq', '', 4 );
    var rfAmpEdit = rfEdit( rfR1, 'Amp', 'rigforge/opts/wiggleAmp', '', 4 );
    var rfR2 = rfRow( rfOptsG );
    var rfSeparateCheck = rfCheck( rfR2, 'Separate dimensions', 'rigforge/opts/wiggleSeparate', false );
    var rfIndividualCheck = rfCheck( rfR2, 'Individual controls', 'rigforge/opts/wiggleIndividual', false );
    var rfR3 = rfRow( rfOptsG );
    var rfLoopDrop = rfDrop( rfR3, 'Loop', 'rigforge/opts/loopType', '4',
        [ 'Offset (default)', 'Loop', 'Ping-Pong', 'Extrapolate', 'Overshoot', 'Bounce' ],
        [ '4', '3', '5', '2', '6', '7' ] );

    var rfReadWiggle = function ()
    {
        return {
            separate: rfSeparateCheck.value,
            individual: rfIndividualCheck.value,
            wiggleFreq: rfFreqEdit.text,
            wiggleAmplitude: rfAmpEdit.text
        };
    };
    var rfReadLoop = function () { return { loopType: rfDropValue( rfLoopDrop ) }; };

    DuScriptUI.separator( rfPage, 'Motion tools' );
    var rfMotion = rfPage.add( 'group' );
    rfMotion.orientation = 'column';
    rfMotion.alignment = [ 'fill', 'top' ];
    rfMotion.spacing = 0;

    rfAddRowButton( rfMotion, 'Kleaner', w16_kleaner, 'Clean the selected keyframes.', function () { rfRunAction( 'kleaner', {} ); } );
    rfAddRowButton( rfMotion, 'Effector', w16_effector, 'Create a spatial effector.', function () { rfRunAction( 'effector', {} ); } );
    rfAddRowButton( rfMotion, 'Effector map', w16_effector_map, 'Map an effector to properties (needs a map layer and properties).', null, false );
    rfAddRowButton( rfMotion, 'Wiggle', w16_wiggle, 'Add a wiggle to the selected properties.', function () { rfRunAction( 'wiggle', rfReadWiggle() ); } );
    rfAddRowButton( rfMotion, 'Random motion', w16_randomize, 'Add random motion to the selected properties.', function () { rfRunAction( 'randomMotion', {} ); } );
    rfAddRowButton( rfMotion, 'Swink', w16_swink, 'Add the Swink effect.', function () { rfRunAction( 'swink', {} ); } );
    rfAddRowButton( rfMotion, 'Wheel', w16_wheel, 'Automate wheel rotation.', function () { rfRunAction( 'wheel', {} ); } );
    rfAddRowButton( rfMotion, 'Move away', w16_move_away, 'Move the layers away from their parent.', function () { rfRunAction( 'moveAway', {} ); } );
    rfAddRowButton( rfMotion, 'Looper', w16_looper, 'Add a loop to the selected properties.', function () { rfRunAction( 'looper', rfReadLoop() ); } );
    rfAddRowButton( rfMotion, 'Motion trail', w16_motion_trail, 'Draw a motion trail.', function () { rfRunAction( 'motionTrail', {} ); } );
    rfAddRowButton( rfMotion, 'Walk/Run cycle', w16_walk_cycle, 'Create a procedural walk or run cycle.', function () { rfRunAction( 'walk', {} ); } );
    rfAddRowButton( rfMotion, 'X-Sheet', w16_x_sheet, 'Adjust the exposure of the animation.', function () { rfRunAction( 'xSheet', {} ); } );
    rfAddRowButton( rfMotion, 'Paint Rig', w16_paint, 'Rig paint effects and brush strokes.', function () { rfRunAction( 'paintRig', {} ); } );
}

function rfBuildAnimationPage()
{
    var rfPage = rfCreatePage( 'animation', 'Animation' );
    var rfOptsG = rfOptionsGroup( rfPage );
    var rfR1 = rfRow( rfOptsG );
    var rfReplaceCheck = rfCheck( rfR1, 'Replace', 'rigforge/opts/pasteReplace', false );
    var rfOffsetCheck = rfCheck( rfR1, 'Offset', 'rigforge/opts/pasteOffset', false );
    var rfReverseCheck = rfCheck( rfR1, 'Reverse', 'rigforge/opts/pasteReverse', false );

    var rfReadPaste = function ()
    {
        return { replace: rfReplaceCheck.value, offset: rfOffsetCheck.value, reverse: rfReverseCheck.value };
    };

    DuScriptUI.separator( rfPage, 'Copy / paste' );
    var rfAnimBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddButton( rfAnimBar, 'Copy', w12_copy, 'Copy the animation of the selected properties.', 'animCopy', function () { return {}; } );
    rfAddButton( rfAnimBar, 'Paste', w12_paste, 'Paste the copied animation.', 'animPaste', rfReadPaste );

    DuScriptUI.separator( rfPage, 'Sequencer' );
    var rfSeqOptsG = rfOptionsGroup( rfPage );
    var rfSeqR1 = rfRow( rfSeqOptsG );
    var rfDurationEdit = rfEdit( rfSeqR1, 'Duration (frames)', 'rigforge/opts/seqDuration', '24', 4 );
    var rfMoveCheck = rfCheck( rfSeqR1, 'Move layers', 'rigforge/opts/seqMoveLayers', true );
    var rfSeqR2 = rfRow( rfSeqOptsG );
    var rfUseInCheck = rfCheck( rfSeqR2, 'Use in points', 'rigforge/opts/seqUseInPoints', true );
    var rfSeqReverseCheck = rfCheck( rfSeqR2, 'Reverse', 'rigforge/opts/seqReverse', false );

    var rfReadSeq = function ()
    {
        return {
            duration: rfDurationEdit.text,
            moveLayers: rfMoveCheck.value,
            useInPoints: rfUseInCheck.value,
            reverse: rfSeqReverseCheck.value
        };
    };

    var rfSeqBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddButton( rfSeqBar, 'Sequence layers', w16_sequencer, 'Sequence the selected layers.', 'seqLayers', rfReadSeq );
    rfAddButton( rfSeqBar, 'Sequence keys', w16_sequencer_times, 'Sequence the selected keyframes.', 'seqKeys', rfReadSeq );

    DuScriptUI.separator( rfPage, 'Time' );
    var rfTimeBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddButton( rfTimeBar, 'Time Remap', w16_time_remap, 'Enable time remapping on the selected layers and adjust their keys.', 'timeRemap', function () { return {}; } );
}

function rfBuildCameraPage()
{
    var rfPage = rfCreatePage( 'camera', 'Camera' );
    DuScriptUI.separator( rfPage, 'Camera tools' );
    var rfBar = DuScriptUI.toolBar( rfPage, 2 );
    rfAddToolButton( rfBar, 'Framing Guides', w16_camera, 'Add framing guides to the active composition.', [ 'RigForge.Camera.frame' ], 'framingGuides' );
    rfAddToolButton( rfBar, '2D Camera', w16_2d_camera, 'Create a 2D camera rig.', [ 'RigForge.Camera.twoDCamera' ], 'cam2D' );
    rfAddToolButton( rfBar, 'Scale Z-Link', w16_scale, 'Link the Z scale of the selected layers.', [ 'RigForge.Camera.scaleZLink' ], 'camScaleZ' );
}

function rfBuildToolsPage()
{
    var rfPage = rfCreatePage( 'tools', 'Tools' );
    DuScriptUI.separator( rfPage, 'Project tools' );
    var rfBar = DuScriptUI.toolBar( rfPage, 2 );

    rfAddToolButton( rfBar, 'Crop precomps', w16_crop, 'Crop the selected precompositions to their content.',
        [ 'RigForge.Tool.cropPrecompositions' ], 'toolCrop' );
    rfAddToolButton( rfBar, 'Search/replace', w16_search_replace, 'Search and replace names in the project.',
        [ 'RigForge.Tool.searchReplace', 'RigForge.SearchReplace.run', 'RigForge.Layer.searchReplace' ], 'toolSearchReplace' );
    rfAddToolButton( rfBar, 'Rename', w16_rename, 'Rename the selected items.',
        [ 'RigForge.Tool.rename', 'RigForge.Layer.renameTool' ], 'toolRename' );
    rfAddToolButton( rfBar, 'Settings', w16_tools, 'Open the RigForge settings.',
        [ 'RigForge.Tool.settings', 'RigForge.Settings.open' ], 'toolSettings' );
    rfAddToolButton( rfBar, 'Notes', w16_text, 'Open the notes.',
        [ 'RigForge.Tool.notes', 'RigForge.Notes.open' ], 'toolNotes' );
    rfAddToolButton( rfBar, 'Layer Manager', w16_layer, 'Open the layer manager.',
        [ 'RigForge.Tool.layerManager', 'RigForge.LayerManager.open' ], 'toolLayerManager' );
    rfAddToolButton( rfBar, 'Reload expressions', w16_update_expression, 'Reload all the expressions.',
        [ 'RigForge.Tool.reloadExpressions' ], 'reloadExpressions' );
}

function rfOpenURL( rfUrl, rfLabelText )
{
    if ( !rfUrl ) { rfStatus( rfLabelText + ': no URL available' ); return; }
    try
    {
        DuSystem.openURL( rfUrl );
        rfStatus( 'Opened ' + rfLabelText );
    }
    catch ( eOpen ) { rfStatus( rfLabelText + ' failed: ' + ( eOpen.message || eOpen ) ); }
}

function rfBuildHelpPage()
{
    var rfPage = rfCreatePage( 'help', 'Get help' );
    var rfNote = DuScriptUI.staticText( rfPage, 'RigForge is built on the Duik Angela engine.\nUse the menu to open a section, and the back arrow to return.' );
    rfNote.alignment = [ 'center', 'top' ];

    var rfBar = rfPage.add( 'group' );
    rfBar.orientation = 'column';
    rfBar.alignment = [ 'fill', 'top' ];
    rfBar.spacing = 0;

    rfAddRowButton( rfBar, 'Documentation', w16_help, 'Open the Duik documentation.', function ()
    {
        var rfUrl = '';
        try { rfUrl = DuESF.docURL; } catch ( eDoc ) {}
        rfOpenURL( rfUrl, 'documentation' );
    } );
    rfAddRowButton( rfBar, 'Report a bug', w16_script, 'Open the bug report page.', function ()
    {
        var rfUrl = '';
        try { rfUrl = DuESF.bugReportURL; } catch ( eBug ) {}
        rfOpenURL( rfUrl, 'bug report' );
    } );
    rfAddRowButton( rfBar, 'About Duik', w16_oco, 'About this panel.', function () { rfShowPage( 'about' ); } );
}

function rfBuildAboutPage()
{
    var rfPage = rfCreatePage( 'about', '\u2665 Duik' );
    var rfVersion = '';
    try { rfVersion = DuESF.scriptVersion; } catch ( eVersion ) {}
    if ( !rfVersion ) rfVersion = '';
    var rfNote = DuScriptUI.staticText( rfPage, 'RigForge panel\nDuik Angela engine\nv' + rfVersion );
    rfNote.alignment = [ 'center', 'top' ];

    var rfBar = rfPage.add( 'group' );
    rfBar.orientation = 'column';
    rfBar.alignment = [ 'fill', 'top' ];
    rfBar.spacing = 0;
    rfAddRowButton( rfBar, 'Back to menu', w16_home, 'Return to the main menu.', function () { rfShowPage( 'menu' ); } );
}

// -------- Main UI --------

function rfHeaderButton( rfHeader, rfIcon, rfTip, rfOnClick )
{
    var rfButton = DuScriptUI.button( rfHeader, '', rfIcon, rfTip );
    if ( rfOnClick ) rfButton.onClick = rfOnClick;
    return rfButton;
}

function rfBuildHeader()
{
    var rfHeader = rfPanel.add( 'group' );
    rfHeader.orientation = 'row';
    rfHeader.alignment = [ 'fill', 'top' ];
    rfHeader.spacing = 2;

    rfHeaderButton( rfHeader, w16_home, 'Main menu', function () { rfShowPage( 'menu' ); } );
    rfHeaderButton( rfHeader, w16_back, 'Back to the menu', function () { rfShowPage( 'menu' ); } );
    rfHeaderButton( rfHeader, w16_tools, 'Settings', function () { rfRunAction( 'toolSettings', {} ); } );
    rfHeaderButton( rfHeader, w16_help, 'Get help', function () { rfShowPage( 'help' ); } );
    rfHeaderButton( rfHeader, w16_script, 'Report a bug', function () { rfShowPage( 'help' ); } );
    rfHeaderButton( rfHeader, w16_oco, 'About Duik', function () { rfShowPage( 'about' ); } );

    var rfFill = rfHeader.add( 'statictext', undefined, ' ' );
    rfFill.alignment = [ 'fill', 'fill' ];
}

function rfBuildBottomBar()
{
    var rfBottom = rfPanel.add( 'group' );
    rfBottom.orientation = 'row';
    rfBottom.alignment = [ 'fill', 'bottom' ];
    rfBottom.spacing = 4;

    try { rfBottom.add( 'image', undefined, w16_heart.binAsString ); } catch ( eHeart ) {}

    var rfPercent = 0;
    try
    {
        var rfFund = parseFloat( DuESF.scriptSettings.get( 'funding/monthlyFund', 0 ) );
        var rfGoal = parseFloat( DuESF.scriptSettings.get( 'funding/fundingGoal', 4000 ) );
        if ( rfGoal > 0 && rfFund > 0 ) rfPercent = Math.round( rfFund / rfGoal * 100 );
    }
    catch ( eFund ) { rfPercent = 0; }
    var rfPercentText = rfBottom.add( 'statictext', undefined, rfPercent + '%' );
    rfPercentText.alignment = [ 'left', 'center' ];

    var rfFill = rfBottom.add( 'statictext', undefined, ' ' );
    rfFill.alignment = [ 'fill', 'fill' ];

    var rfVersion = '';
    try { rfVersion = DuESF.scriptVersion; } catch ( eVersion ) {}
    var rfVersionText = rfBottom.add( 'statictext', undefined, 'v' + ( rfVersion || '' ) );
    rfVersionText.alignment = [ 'right', 'center' ];
}

function buildUI()
{
    rfPanel = thisObj instanceof Panel ? thisObj : new Window( 'palette', 'RigForge', undefined, { resizeable: true } );
    rfPanel.orientation = 'column';
    rfPanel.alignChildren = [ 'fill', 'top' ];
    rfPanel.spacing = 2;

    rfBuildHeader();
    DuScriptUI.separator( rfPanel );

    rfPageStack = rfPanel.add( 'group' );
    rfPageStack.orientation = 'column';
    rfPageStack.alignment = [ 'fill', 'fill' ];
    rfPageStack.spacing = 0;

    DuScriptUI.separator( rfPanel );
    var rfStatusGroup = rfPanel.add( 'group' );
    rfStatusGroup.orientation = 'row';
    rfStatusGroup.alignment = [ 'fill', 'bottom' ];
    rfStatusText = DuScriptUI.staticText( rfStatusGroup, 'Ready.' );
    rfStatusText.alignment = [ 'left', 'center' ];
    var rfStatusFill = rfStatusGroup.add( 'statictext', undefined, ' ' );
    rfStatusFill.alignment = [ 'fill', 'fill' ];

    DuScriptUI.separator( rfPanel );
    rfBuildBottomBar();

    rfBuildMenuPage();
    rfShowPage( 'menu' );

    try
    {
        DuScriptUI.showUI( rfPanel );
    }
    catch ( eShow )
    {
        rfStatus( 'UI show failed: ' + ( eShow.message || eShow ) );
        try { DuScriptUI.uiShown = true; } catch ( eShown ) {}
        try { DuESF.enterRunTime(); } catch ( eRuntime ) {}
        try { if ( rfPanel instanceof Window ) rfPanel.show(); } catch ( eWindow ) {}
        try { rfPanel.layout.layout( true ); } catch ( ePanelLayout ) {}
    }

    rfStatus( 'Ready.' );
}
