"use client";
import { useState } from "react";
import Image from "next/image";
export default function SellerAvatar({
  name,
  src,
  size = 20,
  className = "",
}: {
  name: string;
  src?: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const photo =
    src?.startsWith("/images/avatars/") && !failed ? src : undefined;
  return (
    <span
      className={`avatar seller-avatar ${photo ? "has-avatar-photo" : ""} ${className}`}
    >
      {photo ? (
        <Image
          src={photo}
          alt={`${name} profil fotoğrafı`}
          width={size}
          height={size}
          sizes={`${size}px`}
          unoptimized={photo.endsWith(".gif")}
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{name.slice(0, size > 25 ? 2 : 1)}</span>
      )}
    </span>
  );
}
