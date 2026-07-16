# How to Export Your Google Maps Timeline

PathTrace allows you to import your past location history from Google Maps so you don't have to start from scratch.

> [!IMPORTANT]
> **Has your Timeline moved to your device?**
> Google recently changed how Timeline works. If your Timeline is now stored directly on your phone, **Google Takeout will not work** (it will just give you a file saying "Encrypted Backups"). 
> 
> **To export directly from your Android phone:**
> 1. Open your phone's system **Settings** app (not Google Maps).
> 2. Go to **Location** > **Location Services**.
> 3. Tap on **Timeline**.
> 4. Tap **Export Timeline data**.
> 5. Save the generated `.json` file to your device.
> 6. Open PathTrace and select this file to import!

---

### Legacy Export (Google Takeout)

If your Timeline is still backed up to the cloud (not migrated to on-device yet), you can use Google Takeout:

1. **Go to Google Takeout:**
   Open your browser and navigate to [takeout.google.com](https://takeout.google.com/). Make sure you are logged into the Google account associated with your Maps Timeline.

2. **Deselect All Services:**
   By default, all your Google services are selected for export. Click the **"Deselect all"** button at the top of the list to clear the selections.

3. **Select Location History:**
   Scroll down the list until you find **"Location History (Timeline)"** and check the box next to it. 
   *(Note: Depending on your region and account settings, it might just be called "Location History".)*

4. **Choose Export Format (Optional but recommended):**
   Click on the **"Multiple formats"** button under Location History. Ensure the format is set to **JSON**. (PathTrace supports both JSON and KML, but JSON is generally more detailed for semantic location history like place visits and activity segments).

5. **Proceed to Next Step:**
   Scroll all the way to the bottom of the page and click **"Next step"**.

6. **Choose Export Options:**
   - **Destination:** "Send download link via email" (or save to Google Drive/Dropbox if you prefer).
   - **Frequency:** "Export once".
   - **File type & size:** `.zip` and `2 GB` (or larger if you have a massive history).
   - Click **"Create export"**.

7. **Download and Extract:**
   Google will begin preparing your data. This can take anywhere from a few minutes to a few hours depending on how much history you have. You'll receive an email when it's ready. 
   
   Once downloaded, extract the `.zip` file. Inside the extracted folder (`Takeout/Location History`), you will find your `Records.json` file and/or a `Semantic Location History` folder containing monthly JSON files. 

8. **Import to PathTrace:**
   Transfer the JSON or KML file(s) to your Android device. Open PathTrace, go to the **Settings** tab, tap **Import Google Maps History**, and select your file!
