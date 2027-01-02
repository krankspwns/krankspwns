using System;using UnityEngine;using UnityEngine.Rendering;
namespace UnityEngine.Rendering{ public class VolumeParameter<T>{public void Override(T v){}} public class VolumeComponent:ScriptableObject{} public class VolumeProfile{public T Add<T>()where T:new()=>new T();} public class Volume:MonoBehaviour{public bool isGlobal;public VolumeProfile profile;} }
namespace UnityEngine.Rendering.Universal{
 public class Bloom:VolumeComponent{public VolumeParameter<float> threshold,clamp,scatter,intensity;}
 public class Vignette:VolumeComponent{public VolumeParameter<float> intensity,smoothness;}
 public class ColorAdjustments:VolumeComponent{public VolumeParameter<float> postExposure,contrast,saturation;}
 public class UniversalRenderPipelineAsset:RenderPipelineAsset{public float shadowDistance,shadowDepthBias,shadowNormalBias,cascade2Split;public int shadowCascadeCount,msaaSampleCount,mainLightShadowmapResolution;public bool useSRPBatcher,supportsCameraOpaqueTexture,supportsCameraDepthTexture;public override RenderPipeline CreatePipeline()=>null;}
 public class UniversalAdditionalCameraData:MonoBehaviour{public bool renderPostProcessing,requiresColorTexture,requiresDepthTexture;}
 public static class X{public static UniversalAdditionalCameraData GetUniversalAdditionalCameraData(this Camera c)=>null;}
}
namespace UnityEngine.EventSystems{public class EventSystem:MonoBehaviour{} public class StandaloneInputModule:MonoBehaviour{}}
namespace UnityEngine.UI{
 public class Graphic:MonoBehaviour{public Color color;public RectTransform rectTransform;public Material material;public bool raycastTarget;}
 public class RawImage:Graphic{public Texture texture;public Rect uvRect;}
 public class Image:Graphic{public enum Type{Simple,Sliced,Tiled,Filled} public enum FillMethod{Horizontal,Vertical,Radial90,Radial180,Radial360} public enum Origin360{Bottom,Right,Top,Left} public Sprite sprite;public Type type;public FillMethod fillMethod;public int fillOrigin;public bool fillClockwise;public float fillAmount;}
 public class Text:Graphic{public FontStyle fontStyle;public Font font;public int fontSize;public string text;public TextAnchor alignment;public bool supportRichText;public HorizontalWrapMode horizontalOverflow;public VerticalWrapMode verticalOverflow;}
 public class Shadow:MonoBehaviour{public Vector2 effectDistance;public Color effectColor;}
 public class InputField:MonoBehaviour{public enum ContentType{Standard,Autocorrected,IntegerNumber,DecimalNumber,Alphanumeric,Name,EmailAddress,Password,Pin,Custom} public ContentType contentType;public bool isFocused,interactable;public Text textComponent;public string text;public int characterLimit;}
 public class GraphicRaycaster:MonoBehaviour{}
}
