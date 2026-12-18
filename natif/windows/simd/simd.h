#pragma once
// Même disposition que simd/simd.h dans les structures du monde et de la piste.
// Clang fournit aussi les accesseurs de composantes .xyz et les calculs vectoriels.
#include <cmath>
#include <cstdint>
using simd_float3 = float __attribute__((ext_vector_type(3)));
using simd_float4 = float __attribute__((ext_vector_type(4)));
using simd_uint4 = uint32_t __attribute__((ext_vector_type(4)));
struct simd_float4x4 {simd_float4 columns[4];};
static_assert(sizeof(simd_float3)==16 && alignof(simd_float4)==16);
inline float simd_dot(simd_float3 a,simd_float3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline simd_float3 simd_cross(simd_float3 a,simd_float3 b){return a.yzx*b.zxy-a.zxy*b.yzx;}
inline float simd_length_squared(simd_float3 a){return simd_dot(a,a);}
inline float simd_length(simd_float3 a){return std::sqrt(simd_length_squared(a));}
inline float simd_distance(simd_float3 a,simd_float3 b){return simd_length(a-b);}
inline simd_float3 simd_normalize(simd_float3 a){return a/simd_length(a);}
inline simd_float3 simd_min(simd_float3 a,simd_float3 b){return a<b?a:b;}
inline simd_float3 simd_max(simd_float3 a,simd_float3 b){return a>b?a:b;}
inline float simd_dot(simd_float4 a,simd_float4 b){return simd_dot(a.xyz,b.xyz)+a.w*b.w;}
inline simd_float4 simd_normalize(simd_float4 a){return a/std::sqrt(simd_dot(a,a));}
